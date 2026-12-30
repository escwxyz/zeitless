// `bun run index:knowledge`: has the deployed Worker compare everything with the index now, as it
// also does every night. Needed once, after the index is created.
import { knowledgeQueue } from "./runtime.server";

await knowledgeQueue().send({ kind: "check" });
