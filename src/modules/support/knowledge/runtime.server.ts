import { env } from "cloudflare:workers";

import type { IndexingDeps } from "./indexing.server";
import type { KnowledgeIndex } from "./knowledge-index.port";
import { vectorizeIndex } from "./knowledge-index.vectorize";

let overrides: Partial<IndexingDeps> = {};

/** The index of meanings, or `null` in `vp dev`: Vectorize only exists in the deployed Worker. */
export function knowledgeIndex(): KnowledgeIndex | null {
  if (overrides.index !== undefined) {
    return overrides.index;
  }

  return import.meta.env.PROD ? vectorizeIndex(env.AI, env.KNOWLEDGE) : null;
}

export const knowledgeQueue = (): IndexingDeps["queue"] =>
  overrides.queue ?? env.INDEXING;

/** For tests, which have an index of their own. */
export function overrideKnowledgeDeps(deps: Partial<IndexingDeps>): void {
  overrides = deps;
}
