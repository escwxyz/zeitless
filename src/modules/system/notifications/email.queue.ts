import type { EmailMessage, RenderedEmail } from "./email-message";
import { renderEmail } from "./email-render.server";

/** Where the commerce module puts emails. It never waits for one to be sent. */
export interface Notifications {
  send: (message: EmailMessage) => Promise<void>;
}

/** What actually delivers an email: Cloudflare Email Service, or a fake inbox in tests. */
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
 * hold up or resend the rest; a failed one is retried by the Queue.
 */
export async function deliverEmails(
  batch: MessageBatch<EmailMessage>,
  sender: EmailSender,
  siteName: string
): Promise<void> {
  await Promise.all(
    batch.messages.map(async (message) => {
      try {
        await sender.send(await renderEmail(message.body, siteName));
        message.ack();
      } catch (error) {
        console.error("Could not send email", message.body.kind, error);
        message.retry({ delaySeconds: 60 });
      }
    })
  );
}

export function cloudflareEmailSender(
  binding: SendEmail,
  from: string
): EmailSender {
  return {
    async send({ to, subject, text, html }) {
      await binding.send({ from, to, subject, text, html });
    },
  };
}
