import { z } from "zod";

import { RAW_RESPONSE } from "@/modules/support/workers-ai";

import type { IndexedPassage, KnowledgeIndex } from "./knowledge-index.port";

// Changing it means a new Vectorize index, and indexing everything again (`indexing.server.ts`)
export const EMBEDDING_MODEL = "@cf/qwen/qwen3-embedding-0.6b";

/** The most texts the model takes at once. */
const MAX_TEXTS = 32;

/** The most matches Vectorize returns without their metadata, of which there is none. */
const MAX_MATCHES = 100;

const embeddings = z.object({ data: z.array(z.array(z.number())) });

async function embed(
  ai: Ai,
  input: { documents: string[] } | { queries: string }
): Promise<number[][]> {
  const response = await ai.run(EMBEDDING_MODEL, input, RAW_RESPONSE);

  if (!response.ok) {
    throw new Error(`Workers AI answered with ${response.status}`);
  }

  return embeddings.parse(await response.json()).data;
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
        const vectors = await embed(ai, {
          documents: batch.map(({ text }) => text),
        });

        if (vectors.length !== batch.length) {
          throw new Error(
            `Expected ${batch.length} embeddings, but got ${vectors.length}`
          );
        }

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
    const [vector] = await embed(ai, { queries: query });

    if (vector === undefined) {
      throw new Error("Expected an embedding, but got none");
    }

    const { matches } = await vectorize.query(vector, { topK: MAX_MATCHES });

    return matches.map(({ id }) => id);
  },
});
