import { reportServerError } from "@/modules/system/errors/report-error.server";
import type { EmailMessage } from "@/modules/system/notifications/email-message";

import { queue } from "./queues/emails";
import { scheduled } from "./scheduled";

/** The Workers events the shop handles besides requests: the Cron trigger and the email Queue. */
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
  queue: async (...event) => {
    try {
      await queue(...event);
    } catch (error) {
      if (error instanceof Error) {
        reportServerError(error, "email queue");
      }

      throw error;
    }
  },
} satisfies Omit<ExportedHandler<Env, EmailMessage>, "fetch">;

export type WorkerHandler = ExportedHandler<Env, EmailMessage>;
