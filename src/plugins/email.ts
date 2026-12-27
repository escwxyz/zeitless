import { env } from "cloudflare:workers";
import { cloudflareEmailAdapter } from "payload-cloudflare-email-adapter";
import type {
  CloudflareAttachment,
  CloudflareEmailBinding,
  CloudflareEmailRecipient,
} from "payload-cloudflare-email-adapter";
import { z } from "zod";

import { DEFAULT_SITE } from "@/modules/system/site/site-defaults";

// The adapter leaves an address's `name` and an inline attachment's `contentId` optional, while
// the binding requires them. An address without a name goes out as a plain string, and an inline
// attachment nothing can refer to as a regular one.
const addressSchema = z.union([
  z.string(),
  z
    .object({ name: z.string().optional(), email: z.string() })
    .transform(({ name, email }) =>
      name === undefined || name === "" ? email : { name, email }
    ),
]);

const toAddress = (recipient: CloudflareEmailRecipient) =>
  addressSchema.parse(recipient);

function toAttachment({
  content,
  contentId,
  disposition,
  filename,
  type,
}: CloudflareAttachment): EmailAttachment {
  return disposition === "inline" && contentId !== undefined
    ? { content, contentId, disposition, filename, type }
    : { content, disposition: "attachment", filename, type };
}

const binding: CloudflareEmailBinding = {
  send: async ({ attachments, bcc, cc, from, replyTo, to, ...message }) =>
    await env.EMAIL.send({
      ...message,
      attachments: attachments?.map(toAttachment),
      bcc: bcc?.map(toAddress),
      cc: cc?.map(toAddress),
      from: toAddress(from),
      replyTo: replyTo === undefined ? undefined : toAddress(replyTo),
      to: to.map(toAddress),
    }),
};

/** Sends `payload.sendEmail()` through Cloudflare Email Service, from the shop's address. */
export const configEmailAdapter = () =>
  cloudflareEmailAdapter({
    binding,
    defaultFromAddress: env.EMAIL_FROM,
    defaultFromName: DEFAULT_SITE.name,
  });
