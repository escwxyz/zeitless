import { describe, expect, it } from "vite-plus/test";

import DropReminder from "@/emails/drop-reminder";
import OrderCancelled from "@/emails/order-cancelled";
import OrderConfirmation from "@/emails/order-confirmation";
import OrderShipped from "@/emails/order-shipped";
import VerifyEmail from "@/emails/verify-email";
import WithdrawalRecorded from "@/emails/withdrawal-recorded";

import type { EmailMessage } from "./email-message";
import { renderEmail } from "./email-render.server";

const to = "jo@example.com";

// Every kind of email, with the data its template shows in the preview server
const messages: EmailMessage[] = [
  { kind: "order-confirmation", to, ...OrderConfirmation.PreviewProps },
  { kind: "order-cancelled", to, ...OrderCancelled.PreviewProps },
  { kind: "order-shipped", to, ...OrderShipped.PreviewProps },
  { kind: "withdrawal-recorded", to, ...WithdrawalRecorded.PreviewProps },
  { kind: "drop-reminder", to, ...DropReminder.PreviewProps },
  { kind: "verify-email", to, ...VerifyEmail.PreviewProps },
];

describe(renderEmail, () => {
  it("renders every email's template as HTML with a plain-text version", async () => {
    const rendered = await Promise.all(messages.map(renderEmail));

    expect(
      rendered.every(
        ({ html, text, subject }) =>
          html.startsWith("<!DOCTYPE html") && text !== "" && subject !== ""
      )
    ).toBeTruthy();
    expect(rendered.map(({ subject }) => subject)).toStrictEqual([
      "Your order Z270301-FGHJK",
      "Order Z270301-FGHJK is cancelled",
      "Order Z270301-ABCDE has shipped",
      "Your return for order Z270301-FGHJK",
      "Spring Drop is live",
      "Confirm your email address",
    ]);
  });

  it("links the action in both HTML and plain text", async () => {
    const { html, text } = await renderEmail({
      kind: "verify-email",
      to,
      ...VerifyEmail.PreviewProps,
    });

    expect(html).toContain(
      'href="https://zeitless.com/api/auth/verify-email?token=preview"'
    );
    expect(text).toContain(
      "https://zeitless.com/api/auth/verify-email?token=preview"
    );
  });

  it("lists a Shipment's Pieces and says when more Shipments follow", async () => {
    const shipment = {
      kind: "order-shipped",
      to,
      ...OrderShipped.PreviewProps,
      pieces: ["Arc'teryx Beta LT", "Salomon XT-6"],
    } satisfies EmailMessage;

    const partial = await renderEmail({ ...shipment, moreToFollow: true });
    const last = await renderEmail({ ...shipment, moreToFollow: false });

    expect(partial.text).toContain("Arc'teryx Beta LT");
    expect(partial.text).toContain("Salomon XT-6");
    expect(partial.text).toMatch(/rest of your order will follow/u);
    expect(last.text).not.toMatch(/rest of your order will follow/u);
  });
});
