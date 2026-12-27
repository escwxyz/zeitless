import { shopPayload } from "@/lib/payload.server";
import type { EmailMessage } from "@/modules/system/notifications/email-message";
import {
  deliverEmails,
  payloadEmailSender,
} from "@/modules/system/notifications/email.queue";
import { siteName } from "@/modules/system/site/site.server";

/** The email Queue's consumer. */
export const queue: ExportedHandlerQueueHandler<Env, EmailMessage> = async (
  batch
) => {
  const payload = await shopPayload();

  await deliverEmails(
    batch,
    payloadEmailSender(payload),
    await siteName(payload)
  );
};
