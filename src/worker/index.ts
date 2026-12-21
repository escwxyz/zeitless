import type { EmailMessage } from "@/modules/system/notifications/email-message";

import { queue } from "./queues/emails";
import { scheduled } from "./scheduled";

/** The Workers events the shop handles besides requests: the Cron trigger and the email Queue. */
export const workerHandlers = {
  scheduled,
  queue,
} satisfies Omit<ExportedHandler<Env, EmailMessage>, "fetch">;

export type WorkerHandler = ExportedHandler<Env, EmailMessage>;
