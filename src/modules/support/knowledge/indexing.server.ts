import type { BasePayload } from "payload";

import { sha256 } from "@/lib/tokens";
import { asSupport } from "@/modules/support/support.access";
import { refreshPieceKeywords } from "@/modules/system/search/search-keywords.server";

import {
  indexableIds,
  pieceText,
  readPages,
  readPieces,
} from "./documents.server";
import type { KnowledgeIndex } from "./knowledge-index.port";
import { EMBEDDING_MODEL } from "./knowledge-index.vectorize";
import {
  documentKey,
  KNOWLEDGE_COLLECTIONS,
  passageId,
} from "./knowledge.schema";
import type {
  DocumentRef,
  KnowledgeCollection,
  KnowledgeMessage,
  NamingCollection,
} from "./knowledge.schema";

/** The most messages a Queue takes at once. */
const MAX_MESSAGES = 100;

// D1 takes at most 100 parameters per query
const MAX_DOCUMENTS = 50;

export interface IndexingDeps {
  /** `null` where there is none, as in `vp dev`. */
  index: KnowledgeIndex | null;
  queue: Pick<Queue<KnowledgeMessage>, "send" | "sendBatch">;
}

const inBatches = <Item>(items: readonly Item[], size: number) =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size)
  );

const fingerprintOf = async (texts: readonly string[]) =>
  await sha256(JSON.stringify([EMBEDDING_MODEL, ...texts]));

/** Keeps the index the Assistant searches the same as what the shop publishes. */
export function createIndexing(
  payload: BasePayload,
  { index, queue }: IndexingDeps
) {
  async function send(messages: readonly KnowledgeMessage[]) {
    await Promise.all(
      inBatches(messages, MAX_MESSAGES).map(async (batch) => {
        await queue.sendBatch(batch.map((body) => ({ body })));
      })
    );
  }

  /** What the index should hold of each document. One that isn't published has no texts. */
  async function textsOf(
    collection: KnowledgeCollection,
    ids: readonly string[]
  ): Promise<Map<string, string[]>> {
    if (collection === "pieces") {
      const pieces = await readPieces(
        payload,
        ids,
        // Its text doesn't mention the Price
        { currency: "EUR", rate: 1 },
        asSupport
      );

      return new Map(pieces.map((piece) => [piece.id, [pieceText(piece)]]));
    }

    const pages = await readPages(payload, collection, ids, asSupport);

    return new Map(pages.map(({ id, passages }) => [id, passages]));
  }

  async function record(
    id: string,
    data: { fingerprint: string | null; passages: number },
    isNew: boolean
  ) {
    await (isNew
      ? payload.create({
          collection: "indexed-documents",
          data: { id, ...data },
          ...asSupport,
        })
      : payload.update({
          collection: "indexed-documents",
          id,
          data,
          ...asSupport,
        }));
  }

  /** Makes the index hold what a document says now, or nothing if it isn't there anymore. */
  async function update(ref: DocumentRef, target: KnowledgeIndex) {
    const key = documentKey(ref);

    const [found, entry] = await Promise.all([
      textsOf(ref.collection, [ref.id]),
      payload.findByID({
        collection: "indexed-documents",
        id: key,
        disableErrors: true,
        ...asSupport,
      }),
    ]);

    const texts = found.get(ref.id) ?? [];
    const before = entry?.passages ?? 0;

    if (texts.length === 0 && entry === null) {
      return;
    }

    const fingerprint = await fingerprintOf(texts);

    if (entry?.fingerprint === fingerprint) {
      return;
    }

    // First, so that whatever is added gets removed again even if this stops halfway
    await record(
      key,
      { fingerprint: null, passages: Math.max(before, texts.length) },
      entry === null
    );

    if (texts.length > 0) {
      await target.put(
        texts.map((text, position) => ({ id: passageId(ref, position), text }))
      );
    }

    if (before > texts.length) {
      await target.remove(
        Array.from({ length: before - texts.length }, (_, extra) =>
          passageId(ref, texts.length + extra)
        )
      );
    }

    await (texts.length === 0
      ? payload.delete({
          collection: "indexed-documents",
          id: key,
          ...asSupport,
        })
      : record(key, { fingerprint, passages: texts.length }, false));
  }

  /** Has every Piece that names a Brand, Category or Style looked at again. */
  async function updatePiecesOf(collection: NamingCollection, id: string) {
    const field = collection === "categories" ? "category" : collection;

    const { docs } = await payload.find({
      collection: "pieces",
      where: { [field]: { equals: id } },
      select: {},
      depth: 0,
      pagination: false,
      ...asSupport,
    });

    await send(
      docs.map((piece) => ({
        kind: "document",
        collection: "pieces",
        id: piece.id,
        renamed: true,
      }))
    );
  }

  /**
   * Finds every difference between the shop and the index: what was never indexed, what a failed
   * message left behind, and the Pieces that Checkouts and Orders sold or brought back.
   */
  async function check() {
    const { docs: entries } = await payload.find({
      collection: "indexed-documents",
      select: { fingerprint: true },
      pagination: false,
      ...asSupport,
    });

    const known = new Map(
      entries.map(({ id, fingerprint }) => [id, fingerprint])
    );

    const changed = await Promise.all(
      KNOWLEDGE_COLLECTIONS.map(async (collection) => {
        const ids = await indexableIds(payload, collection, asSupport);

        const texts = await Promise.all(
          inBatches(ids, MAX_DOCUMENTS).map(
            async (batch) => await textsOf(collection, batch)
          )
        );

        const documents = await Promise.all(
          texts
            .flatMap((found) => [...found])
            .map(async ([id, passages]) => ({
              ref: { collection, id },
              fingerprint: await fingerprintOf(passages),
            }))
        );

        const current = new Set(documents.map(({ ref }) => documentKey(ref)));

        const gone = [...known.keys()].flatMap((key) => {
          const id = key.slice(documentKey({ collection, id: "" }).length);

          return key === documentKey({ collection, id }) && !current.has(key)
            ? [{ collection, id }]
            : [];
        });

        return [
          ...documents.flatMap(({ fingerprint, ref }) =>
            known.get(documentKey(ref)) === fingerprint ? [] : [ref]
          ),
          ...gone,
        ];
      })
    );

    await send(changed.flat().map((ref) => ({ kind: "document", ...ref })));
  }

  return {
    async handle(message: KnowledgeMessage): Promise<void> {
      if (message.kind === "renamed") {
        await updatePiecesOf(message.collection, message.id);
      } else if (message.kind === "check") {
        await (index === null ? null : check());
      } else {
        if (message.collection === "pieces" && message.renamed === true) {
          await refreshPieceKeywords(payload, message.id);
        }

        await (index === null ? null : update(message, index));
      }
    },
  };
}
