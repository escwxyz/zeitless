import type { BasePayload } from "payload";

import type { EmailMessage, RenderedEmail } from "./email-message";
import { renderEmail } from "./email-render.server";

// Resend allows 10 requests a second. This holds across batches because the Queue runs one consumer
// at a time (`max_concurrency` in wrangler.jsonc).
const SEND_INTERVAL_MS = 125;

/** Where the commerce module puts emails. It never waits for one to be sent. */
export interface Notifications {
  send: (message: EmailMessage) => Promise<void>;
}

/** What actually delivers an email: Payload's email adapter, or a fake inbox in tests. */
export interface EmailSender {
  send: (email: RenderedEmail) => Promise<void>;
}

export function queueNotifications(queue: Queue<EmailMessage>): Notifications {
  return {
    async send(message) {
      await queue.send(message, { contentType: "json" });
    },
  };
}

/**
 * The Queue consumer. Each message is acknowledged on its own, so one failing address doesn't
 * hold up or resend the rest; a failed one is retried by the Queue. They are spaced out to stay
 * under the provider's rate limit.
 */
export async function deliverEmails(
  batch: MessageBatch<EmailMessage>,
  sender: EmailSender,
  siteName: string
): Promise<void> {
  await Promise.all(
    batch.messages.map(async (message, index) => {
      try {
        const email = await renderEmail(message.body, siteName);
        await scheduler.wait(index * SEND_INTERVAL_MS);
        await sender.send(email);
        message.ack();
      } catch (error) {
        console.error("Could not send email", message.body.kind, error);
        message.retry({ delaySeconds: 60 });
      }
    })
  );
}

/** Delivers through Payload's email adapter (`plugins/email.ts`), from the shop's address. */
export function payloadEmailSender(
  payload: Pick<BasePayload, "sendEmail">
): EmailSender {
  return {
    async send({ to, subject, text, html }) {
      await payload.sendEmail({ to, subject, text, html });
    },
  };
}
