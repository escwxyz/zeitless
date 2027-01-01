import { env } from "cloudflare:workers";

import { d1DataVersions } from "./data-versions.d1";
import type { KeptKind } from "./kept-kinds";

/**
 * Raises the kind's version once a change to it is saved or deleted. Staff see an error if that
 * fails: the change itself is saved, but would show late, and saving again puts that right.
 */
export const raiseVersion = (kind: KeptKind) => async (): Promise<void> => {
  await d1DataVersions(env.DATABASE).raise(kind);
};
