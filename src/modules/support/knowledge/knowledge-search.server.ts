import type { BasePayload } from "payload";

import { asVisitor } from "@/lib/visitor.access";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";
import { reportServerError } from "@/modules/system/errors/report-error.server";

import { readPages, readPieces } from "./documents.server";
import type { KnowledgePage, Pricing } from "./documents.server";
import type { KnowledgeIndex } from "./knowledge-index.port";
import {
  documentKey,
  KNOWLEDGE_COLLECTIONS,
  parsePassageId,
} from "./knowledge.schema";
import type { DocumentRef } from "./knowledge.schema";
import { findByNames } from "./names.d1";

const MAX_PIECES = 5;
const MAX_PAGES = 4;

/** Read of each kind, as some may be Sold or unpublished by now. */
const MAX_READ = 20;

/** A visitor waits for the answer, and names alone are better than nothing. */
const TIMEOUT_MS = 3000;

/** How much less the next match in a list counts. The usual value for joining ranked lists. */
const RANK_OFFSET = 60;

export interface FoundPage extends Pick<
  KnowledgePage,
  "collection" | "title" | "path"
> {
  /** The passage that fits the query best, as the page says it now. */
  text: string;
}

export interface Found {
  pieces: PieceView[];
  pages: FoundPage[];
}

export interface KnowledgeSearchDeps {
  db: D1Database;
  index: KnowledgeIndex | null;
  pricing: Pricing;
}

async function nearest(index: KnowledgeIndex, query: string) {
  const passages = await Promise.race([
    index.nearest(query),
    scheduler.wait(TIMEOUT_MS).then(() => null),
  ]);

  if (passages === null) {
    throw new Error("The index took too long to answer");
  }

  return passages.flatMap((passage) => parsePassageId(passage) ?? []);
}

/** What the Assistant searches the shop with, by meaning and by name. */
export function createKnowledgeSearch(
  payload: BasePayload,
  { db, index, pricing }: KnowledgeSearchDeps
) {
  async function byMeaning(query: string) {
    try {
      return index === null ? [] : await nearest(index, query);
    } catch (error) {
      if (error instanceof Error) {
        reportServerError(error, "searching the index");
      }

      return [];
    }
  }

  /**
   * The Pieces and pages that fit a query best. The index and the names only say which they are.
   * What comes back is read as a visitor, so it is current and nothing unpublished gets out.
   */
  async function find(query: string): Promise<Found> {
    const [passages, named] = await Promise.all([
      byMeaning(query),
      findByNames(db, query),
    ]);

    const documents = new Map<
      string,
      { ref: DocumentRef; score: number; position: number }
    >();

    const count = (ref: DocumentRef, rank: number, position = 0) => {
      const key = documentKey(ref);
      const known = documents.get(key);
      const score = 1 / (RANK_OFFSET + rank);

      documents.set(
        key,
        known === undefined
          ? { ref, position, score }
          : { ...known, score: known.score + score }
      );
    };

    const seen = new Set<string>();

    for (const { position, ref } of passages) {
      // Only its best passage counts, or long pages would win
      if (!seen.has(documentKey(ref))) {
        seen.add(documentKey(ref));
        count(ref, seen.size, position);
      }
    }

    for (const [rank, ref] of named.entries()) {
      count(ref, rank + 1);
    }

    const ranked = [...documents.values()].toSorted(
      (one, other) => other.score - one.score
    );

    const pieceIds = ranked
      .flatMap(({ ref }) => (ref.collection === "pieces" ? [ref.id] : []))
      .slice(0, MAX_READ);

    const wantedPages = ranked
      .filter(({ ref }) => ref.collection !== "pieces")
      .slice(0, MAX_READ);

    const [pieces, ...pages] = await Promise.all([
      readPieces(payload, pieceIds, pricing, asVisitor),
      ...KNOWLEDGE_COLLECTIONS.flatMap((collection) =>
        collection === "pieces"
          ? []
          : [
              readPages(
                payload,
                collection,
                wantedPages.flatMap(({ ref }) =>
                  ref.collection === collection ? [ref.id] : []
                ),
                asVisitor
              ),
            ]
      ),
    ]);

    const byKey = new Map(
      pages.flat().map((page) => [documentKey(page), page])
    );

    return {
      pieces: pieceIds
        .flatMap((id) => pieces.find((piece) => piece.id === id) ?? [])
        .slice(0, MAX_PIECES),
      pages: wantedPages
        .flatMap(({ position, ref }): FoundPage[] => {
          const page = byKey.get(documentKey(ref));
          // It may have become shorter since it was indexed
          const text = page?.passages[position] ?? page?.passages[0];

          return page === undefined || text === undefined
            ? []
            : [
                {
                  collection: page.collection,
                  title: page.title,
                  path: page.path,
                  text,
                },
              ];
        })
        .slice(0, MAX_PAGES),
    };
  }

  return { find };
}
