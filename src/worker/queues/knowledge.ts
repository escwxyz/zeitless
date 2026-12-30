import { shopPayload } from "@/lib/payload.server";
import { updateKnowledge } from "@/modules/support/knowledge/knowledge.queue";
import type { KnowledgeMessage } from "@/modules/support/knowledge/knowledge.schema";
import {
  knowledgeIndex,
  knowledgeQueue,
} from "@/modules/support/knowledge/runtime.server";

// As in wrangler.jsonc
const NAME = "zeitless-indexing";

export const isAboutKnowledge = (
  batch: MessageBatch
): batch is MessageBatch<KnowledgeMessage> => batch.queue === NAME;

/** The consumer of the Queue that keeps the Assistant's index up to date. */
export async function knowledgeQueueConsumer(
  batch: MessageBatch<KnowledgeMessage>
): Promise<void> {
  await updateKnowledge(batch, await shopPayload(), {
    index: knowledgeIndex(),
    queue: knowledgeQueue(),
  });
}
