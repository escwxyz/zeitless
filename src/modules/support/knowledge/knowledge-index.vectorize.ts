import type { IndexedPassage, KnowledgeIndex } from "./knowledge-index.port";

// Changing it means a new Vectorize index, and indexing everything again (`indexing.server.ts`)
export const EMBEDDING_MODEL = "@cf/qwen/qwen3-embedding-0.6b";

/** The most texts the model takes at once. */
const MAX_TEXTS = 32;

/** The most matches Vectorize returns without their metadata, of which there is none. */
const MAX_MATCHES = 100;

function vectorsOf({ data }: { data?: number[][] }, expected: number) {
  if (data?.length !== expected) {
    throw new Error(
      `Expected ${expected} embeddings, but got ${data?.length ?? 0}`
    );
  }

  return data;
}

const inBatches = (passages: readonly IndexedPassage[]) =>
  Array.from({ length: Math.ceil(passages.length / MAX_TEXTS) }, (_, index) =>
    passages.slice(index * MAX_TEXTS, (index + 1) * MAX_TEXTS)
  );

/** Vectorize, with embeddings from Workers AI. Both are within the plan's allowance (ADR 0010). */
export const vectorizeIndex = (
  ai: Ai,
  vectorize: VectorizeIndex
): KnowledgeIndex => ({
  async put(passages) {
    await Promise.all(
      inBatches(passages).map(async (batch) => {
        const vectors = vectorsOf(
          await ai.run(EMBEDDING_MODEL, {
            documents: batch.map(({ text }) => text),
          }),
          batch.length
        );

        await vectorize.upsert(
          batch.flatMap(({ id }, index) => {
            const values = vectors[index];

            return values === undefined ? [] : [{ id, values }];
          })
        );
      })
    );
  },

  async remove(ids) {
    await vectorize.deleteByIds([...ids]);
  },

  async nearest(query) {
    const [vector = []] = vectorsOf(
      await ai.run(EMBEDDING_MODEL, { queries: query }),
      1
    );

    const { matches } = await vectorize.query(vector, { topK: MAX_MATCHES });

    return matches.map(({ id }) => id);
  },
});
