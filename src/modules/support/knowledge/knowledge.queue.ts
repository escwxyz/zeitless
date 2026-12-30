import type { BasePayload } from "payload";

import { reportServerError } from "@/modules/system/errors/report-error.server";

import { createIndexing } from "./indexing.server";
import type { IndexingDeps } from "./indexing.server";
import { documentKey, knowledgeMessage } from "./knowledge.schema";
import type { KnowledgeMessage } from "./knowledge.schema";

const RETRY_SECONDS = 60;

/** Messages about the same document become one, so nothing works on a document twice at once. */
function byDocument(messages: readonly Message[]) {
  const groups = new Map<
    string,
    { body: KnowledgeMessage; messages: Message[] }
  >();

  for (const message of messages) {
    const body = knowledgeMessage.parse(message.body);

    const key =
      body.kind === "document" ? documentKey(body) : JSON.stringify(body);

    const group = groups.get(key);

    if (group === undefined) {
      groups.set(key, { body, messages: [message] });
    } else {
      group.messages.push(message);

      if (body.kind === "document" && body.renamed === true) {
        group.body = body;
      }
    }
  }

  return [...groups.values()];
}

/** The index's Queue consumer. What still fails after its retries is found by the nightly check. */
export async function updateKnowledge(
  batch: Pick<MessageBatch, "messages">,
  payload: BasePayload,
  deps: IndexingDeps
): Promise<void> {
  const indexing = createIndexing(payload, deps);

  await Promise.all(
    byDocument(batch.messages).map(async ({ body, messages }) => {
      try {
        await indexing.handle(body);

        for (const message of messages) {
          message.ack();
        }
      } catch (error) {
        if (error instanceof Error) {
          reportServerError(error, "indexing");
        }

        for (const message of messages) {
          message.retry({ delaySeconds: RETRY_SECONDS });
        }
      }
    })
  );
}
