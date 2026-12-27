import { resendAdapter } from "@payloadcms/email-resend";
import { env } from "cloudflare:workers";
import type { EmailAdapter } from "payload";

import { DEFAULT_SITE } from "@/modules/system/site/site-defaults";

const sender = {
  defaultFromAddress: env.EMAIL_FROM,
  defaultFromName: DEFAULT_SITE.name,
};

/** Writes emails to the console, so sign-in codes and links are usable in development. */
const logAdapter: EmailAdapter = ({ payload }) => ({
  ...sender,
  name: "log",
  sendEmail: async ({ to, subject, text }) => {
    payload.logger.info({ msg: "Email not sent", to, subject, text });
    await Promise.resolve();
  },
});

/**
 * Sends `payload.sendEmail()` through Resend, from the shop's address. Without a key, emails are
 * only logged, except in production, where sending fails and the Queue retries.
 */
export const configEmailAdapter = (apiKey = ""): EmailAdapter =>
  apiKey === "" && process.env.NODE_ENV !== "production"
    ? logAdapter
    : resendAdapter({ ...sender, apiKey });
