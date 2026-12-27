import {
  createExecutionContext,
  createMessageBatch,
  getQueueResult,
} from "cloudflare:test";
import { describe, expect, it } from "vite-plus/test";

import type { EmailMessage, RenderedEmail } from "./email-message";
import { deliverEmails } from "./email.queue";

const shipped: EmailMessage = {
  kind: "order-shipped",
  to: "alex@example.com",
  orderNumber: "Z270301-ABCDE",
  pieces: ["Arc'teryx Beta LT"],
  moreToFollow: false,
  carrier: "DHL",
  trackingNumber: "00340434",
  trackingUrl: "https://www.dhl.de/track?piececode=00340434",
};

const reminder: EmailMessage = {
  kind: "drop-reminder",
  to: "sam@example.com",
  dropName: "Spring Drop",
  dropUrl: "https://zeitless.com/drops/spring-drop",
};

const confirmation: EmailMessage = {
  kind: "order-confirmation",
  to: "jo@example.com",
  order: {
    orderNumber: "Z270301-FGHJK",
    link: "https://zeitless.com/orders/token",
    lines: [
      { title: "Gore-Tex Shell", price: { amount: 9200, currency: "USD" } },
    ],
    shipping: { amount: 3800, currency: "USD" },
    total: { amount: 13_000, currency: "USD" },
  },
  cancellationWindowClosesAt: "2027-03-01T11:00:00.000Z",
  dutiesOnDelivery: true,
};

/** An email provider that delivers to an inbox, or fails for one address. */
function inbox(failFor?: string) {
  const sent: RenderedEmail[] = [];

  return {
    sent,
    sender: {
      send: async (email: RenderedEmail) => {
        await scheduler.wait(0);

        if (email.to === failFor) {
          throw new Error("Provider is down");
        }

        sent.push(email);
      },
    },
  };
}

const message = (id: string, body: EmailMessage) => ({
  id,
  timestamp: new Date(),
  attempts: 1,
  body,
});

describe(deliverEmails, () => {
  it("sends each queued email and retries only the one that failed", async () => {
    const { sent, sender } = inbox("sam@example.com");

    const batch = createMessageBatch<EmailMessage>("zeitless-emails", [
      message("a", shipped),
      message("b", reminder),
    ]);

    await deliverEmails(batch, sender, "Zeitless");
    const result = await getQueueResult(batch, createExecutionContext());

    expect(result.explicitAcks).toStrictEqual(["a"]);
    expect(result.retryMessages).toStrictEqual([{ msgId: "b" }]);
    expect(sent).toStrictEqual([
      expect.objectContaining({
        to: "alex@example.com",
        subject: "Order Z270301-ABCDE has shipped",
        text: expect.stringContaining(
          "https://www.dhl.de/track?piececode=00340434"
        ),
      }),
    ]);
  });

  it("states the withdrawal right and duties in the Order confirmation", async () => {
    const { sent, sender } = inbox();

    const batch = createMessageBatch<EmailMessage>("zeitless-emails", [
      message("c", confirmation),
    ]);

    await deliverEmails(batch, sender, "Zeitless");
    const text = sent[0]?.text ?? "";

    expect(text).toContain("$92.00");
    expect(text).toContain("https://zeitless.com/orders/token");
    expect(text).toContain("Import duties and taxes are paid on delivery");
    expect(text).toContain("within 14 days of receiving its last");
    expect(text).toContain("return postage");
  });
});
