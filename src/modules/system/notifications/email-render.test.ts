import { describe, expect, it } from "vite-plus/test";

import DropReminder from "@/emails/drop-reminder";
import EmailChangeCode from "@/emails/email-change-code";
import EmailChanged from "@/emails/email-changed";
import NewsConfirmation from "@/emails/news-confirmation";
import OrderCancelled from "@/emails/order-cancelled";
import OrderConfirmation from "@/emails/order-confirmation";
import OrderShipped from "@/emails/order-shipped";
import SignInCode from "@/emails/sign-in-code";
import StaffPassword from "@/emails/staff-password";
import StaffReply from "@/emails/staff-reply";
import StaffRequest from "@/emails/staff-request";
import StaffWithdrawal from "@/emails/staff-withdrawal";
import WithdrawalReceived from "@/emails/withdrawal-received";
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
  { kind: "withdrawal-received", to, ...WithdrawalReceived.PreviewProps },
  { kind: "staff-withdrawal", to, ...StaffWithdrawal.PreviewProps },
  { kind: "drop-reminder", to, ...DropReminder.PreviewProps },
  { kind: "sign-in-code", to, ...SignInCode.PreviewProps },
  { kind: "email-change-code", to, ...EmailChangeCode.PreviewProps },
  { kind: "email-changed", to, ...EmailChanged.PreviewProps },
  { kind: "staff-password", to, ...StaffPassword.PreviewProps },
  { kind: "news-confirmation", to, ...NewsConfirmation.PreviewProps },
  { kind: "staff-request", to, ...StaffRequest.PreviewProps },
  { kind: "staff-reply", to, ...StaffReply.PreviewProps },
];

describe(renderEmail, () => {
  it("renders every email's template as HTML with a plain-text version", async () => {
    const rendered = await Promise.all(
      messages.map(async (message) => await renderEmail(message, "Zeitless"))
    );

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
      "We received your withdrawal from order Z270301-FGHJK",
      "Withdrawal from order Z270301-FGHJK",
      "Spring Drop is live",
      "482913 is your sign-in code",
      "482913 confirms your new email address",
      "Your Zeitless email address was changed",
      "Your Zeitless admin account",
      "Confirm your sign-up for Zeitless's news",
      "Someone is waiting in the chat",
      "Jie from Zeitless replied to you",
    ]);
  });

  it("links the action in both HTML and plain text", async () => {
    const { html, text } = await renderEmail(
      {
        kind: "drop-reminder",
        to,
        ...DropReminder.PreviewProps,
      },
      "Zeitless"
    );

    const { dropUrl } = DropReminder.PreviewProps;

    expect(html).toContain(`href="${dropUrl}"`);
    expect(text).toContain(dropUrl);
  });

  it("shows the sign-in code in both HTML and plain text", async () => {
    const { html, text } = await renderEmail(
      {
        kind: "sign-in-code",
        to,
        code: "012345",
      },
      "Zeitless"
    );

    expect(html).toContain("012345");
    expect(text).toContain("012345");
  });

  it("lists a Shipment's Pieces and says when more Shipments follow", async () => {
    const shipment = {
      kind: "order-shipped",
      to,
      ...OrderShipped.PreviewProps,
      pieces: ["Arc'teryx Beta LT", "Salomon XT-6"],
    } satisfies EmailMessage;

    const partial = await renderEmail(
      { ...shipment, moreToFollow: true },
      "Zeitless"
    );

    const last = await renderEmail(
      { ...shipment, moreToFollow: false },
      "Zeitless"
    );

    expect(partial.text).toContain("Arc'teryx Beta LT");
    expect(partial.text).toContain("Salomon XT-6");
    expect(partial.text).toMatch(/rest of your order will follow/u);
    expect(last.text).not.toMatch(/rest of your order will follow/u);
  });

  it("proves what a Customer withdrew from, and when", async () => {
    const { html, text } = await renderEmail(
      {
        kind: "withdrawal-received",
        to,
        ...WithdrawalReceived.PreviewProps,
      },
      "Zeitless"
    );

    const { policyUrl } = WithdrawalReceived.PreviewProps;

    expect(html).toContain(`href="${policyUrl}"`);
    expect(text).toContain("Alex Example");
    expect(text).toContain("Z270301-FGHJK");
    expect(text).toContain("Stone Island Overshirt, Margiela Tabi Boots");
    expect(text).toMatch(/Mar 9, 2027, 6:24\sPM UTC/u);
  });

  it("calls the shop what the site settings say", async () => {
    const rendered = await Promise.all(
      messages.map(async (message) => await renderEmail(message, "Renamed"))
    );

    expect(
      rendered.every(
        ({ html, subject, text }) =>
          text.includes("Renamed") &&
          !/zeitless(?!\.com)/iu.test(`${subject}${html}`)
      )
    ).toBeTruthy();
  });
});
