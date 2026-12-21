import { emailSender } from "@/modules/ecommerce/commerce/runtime.server";
import type { EmailMessage } from "@/modules/system/notifications/email-message";
import { deliverEmails } from "@/modules/system/notifications/email.queue";

/** The email Queue's consumer. */
export const queue: ExportedHandlerQueueHandler<Env, EmailMessage> = async (
  batch
) => {
  await deliverEmails(batch, emailSender());
};
