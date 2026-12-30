import type { KnowledgeMessage } from "@/modules/support/knowledge/knowledge.schema";
import { reportServerError } from "@/modules/system/errors/report-error.server";
import type { EmailMessage } from "@/modules/system/notifications/email-message";

import { queue as emails } from "./queues/emails";
import { isAboutKnowledge, knowledgeQueueConsumer } from "./queues/knowledge";
import { scheduled } from "./scheduled";

/** Whatever the shop puts on its Queues. */
type QueueMessage = EmailMessage | KnowledgeMessage;

const isEmails = (
  batch: MessageBatch<QueueMessage>
): batch is MessageBatch<EmailMessage> => !isAboutKnowledge(batch);

/** The Workers events the shop handles besides requests: the Cron triggers and the Queues. */
export const workerHandlers = {
  scheduled: async (...event) => {
    try {
      await scheduled(...event);
    } catch (error) {
      if (error instanceof Error) {
        reportServerError(error, "scheduled work");
      }

      throw error;
    }
  },
  queue: async (batch, ...context) => {
    try {
      if (isAboutKnowledge(batch)) {
        await knowledgeQueueConsumer(batch);
      } else if (isEmails(batch)) {
        await emails(batch, ...context);
      }
    } catch (error) {
      if (error instanceof Error) {
        reportServerError(error, batch.queue);
      }

      throw error;
    }
  },
} satisfies Omit<ExportedHandler<Env, QueueMessage>, "fetch">;

export type WorkerHandler = ExportedHandler<Env, QueueMessage>;
