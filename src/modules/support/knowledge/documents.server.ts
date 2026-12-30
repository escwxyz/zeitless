import type { BasePayload } from "payload";

import type { asVisitor } from "@/lib/visitor.access";
import {
  ARCHIVED_PIECE_STATES,
  PUBLIC_PIECE_STATES,
} from "@/modules/ecommerce/catalogue/piece-state";
import { PIECE_FIELDS } from "@/modules/ecommerce/catalogue/piece-view";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";
import { pieceViews } from "@/modules/ecommerce/catalogue/piece-view.server";
import type { Currency } from "@/modules/ecommerce/pricing/currencies";
import type { asSupport } from "@/modules/support/support.access";
import { LEGAL_PAGES } from "@/modules/system/site/legal-pages";
import { pagePath } from "@/modules/system/site/page-paths";

import type { KnowledgeCollection } from "./knowledge.schema";
import { splitText } from "./passages";
import { textBlocks } from "./rich-text";

/** As a visitor, or everything that belongs in the index. */
type ReadAccess = typeof asVisitor | typeof asSupport;

export interface Pricing {
  currency: Currency;
  rate: number;
}

/** Something to read other than a Piece, as the shop says it now. */
export interface KnowledgePage {
  collection: Exclude<KnowledgeCollection, "pieces">;
  id: string;
  title: string;
  /** Where visitors find it. An FAQ has no page. */
  path: string | null;
  passages: string[];
}

/** Pieces someone may still buy. The Assistant doesn't recommend what is gone. */
export const SEARCHED_PIECE_STATES = PUBLIC_PIECE_STATES.filter(
  (state) => !ARCHIVED_PIECE_STATES.includes(state)
);

const IS_SEARCHED = { state: { in: [...SEARCHED_PIECE_STATES] } };

// One with a later publish date is in the index already, but visitors can't read it before then
const IS_PUBLISHED = { _status: { equals: "published" } };

/** The Pieces with these IDs that visitors could buy, in no particular order. */
export async function readPieces(
  payload: BasePayload,
  ids: readonly string[],
  pricing: Pricing,
  access: ReadAccess
): Promise<PieceView[]> {
  if (ids.length === 0) {
    return [];
  }

  const { docs } = await payload.find({
    collection: "pieces",
    where: { and: [{ id: { in: [...ids] } }, IS_SEARCHED] },
    select: PIECE_FIELDS,
    depth: 0,
    pagination: false,
    ...access,
  });

  return await pieceViews(payload, docs, pricing);
}

async function readLegalPages(
  payload: BasePayload,
  ids: readonly string[],
  access: ReadAccess
): Promise<KnowledgePage[]> {
  const pages = await Promise.all(
    LEGAL_PAGES.filter(({ slug }) => ids.includes(slug)).map(
      async ({ slug }) => {
        const { content, title, updatedAt } = await payload.findGlobal({
          slug,
          depth: 0,
          ...access,
        });

        return { slug, content, title, updatedAt };
      }
    )
  );

  return pages.flatMap(({ slug, content, title, updatedAt }) =>
    // One that was never saved has no date
    updatedAt === null || updatedAt === undefined
      ? []
      : [
          {
            collection: "legal-pages" as const,
            id: slug,
            title,
            path: `/legal/${slug}`,
            passages: splitText(title, textBlocks(content)),
          },
        ]
  );
}

/** The documents with these IDs, except those that aren't published. */
export async function readPages(
  payload: BasePayload,
  collection: KnowledgePage["collection"],
  ids: readonly string[],
  access: ReadAccess
): Promise<KnowledgePage[]> {
  if (ids.length === 0) {
    return [];
  }

  if (collection === "legal-pages") {
    return await readLegalPages(payload, ids, access);
  }

  const options = { depth: 0, pagination: false, ...access };
  const wanted = { id: { in: [...ids] } };

  if (collection === "articles") {
    const { docs } = await payload.find({
      collection,
      where: { and: [wanted, IS_PUBLISHED] },
      select: { title: true, slug: true, excerpt: true, content: true },
      ...options,
    });

    return docs.map(({ content, excerpt, id, slug, title }) => ({
      collection,
      id,
      title,
      path: pagePath(collection, slug),
      passages: splitText(title, [
        { text: excerpt, isHeading: false },
        ...textBlocks(content),
      ]),
    }));
  }

  if (collection === "brands") {
    const { docs } = await payload.find({
      collection,
      where: wanted,
      select: { name: true, slug: true, description: true },
      ...options,
    });

    return docs.map(({ description, id, name, slug }) => ({
      collection,
      id,
      title: name,
      path: pagePath(collection, slug),
      passages: splitText(name, [{ text: description, isHeading: false }]),
    }));
  }

  const { docs } = await payload.find({
    collection,
    where: wanted,
    select: { question: true, answer: true },
    ...options,
  });

  return docs.map(({ answer, id, question }) => ({
    collection,
    id,
    title: question,
    path: null,
    passages: [`${question}\n${answer}`],
  }));
}

/**
 * What a Piece is found by. Its state and Price change without a save, so they are only ever read
 * live, and its Cost isn't read at all.
 */
export function pieceText(piece: PieceView): string {
  const facts = [
    piece.brands.join(" x "),
    piece.category,
    ...piece.styles,
    piece.season,
    piece.era,
    piece.fit,
    `Size ${piece.sizeLabel}`,
    `Condition: ${piece.condition}`,
  ].filter((fact) => fact !== null && fact !== "");

  return [piece.title, facts.join(", "), piece.description, piece.conditionNote]
    .filter((line) => line !== null && line !== "")
    .join("\n");
}

/** The IDs of everything in a collection that belongs in the index. */
export async function indexableIds(
  payload: BasePayload,
  collection: KnowledgeCollection,
  access: typeof asSupport
): Promise<string[]> {
  if (collection === "legal-pages") {
    return LEGAL_PAGES.map(({ slug }) => slug);
  }

  const options = {
    select: {},
    depth: 0,
    pagination: false,
    ...access,
  };

  const { docs } =
    collection === "pieces"
      ? await payload.find({ collection, where: IS_SEARCHED, ...options })
      : await payload.find({
          collection,
          where: collection === "articles" ? IS_PUBLISHED : {},
          ...options,
        });

  return docs.map(({ id }) => id);
}
