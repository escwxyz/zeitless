import { z } from "zod";

import { EMAIL_CODE_LENGTH } from "./email-code";

const SITE = "https://site.invalid";

/** Parsed as a browser would, since it reads `/\host` and `/<tab>/host` as another site too. */
const isPathOnSite = (value: string) =>
  value.startsWith("/") &&
  URL.canParse(value, SITE) &&
  new URL(value, SITE).origin === SITE;

/** `?redirect=` after signing in, kept only when it is a path on this site. */
export const redirectSearchSchema = z.object({
  redirect: z.string().refine(isPathOnSite).optional().catch(undefined),
});

/** The sign-in page, where a failed Google sign-in returns with `?error=`. */
export const authSearchSchema = redirectSearchSchema.extend({
  error: z.string().optional().catch(undefined),
});

export const signInSchema = z.object({
  email: z.email(),
});

export const emailCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(new RegExp(`^\\d{${EMAIL_CODE_LENGTH}}$`, "u")),
});

export const nameSchema = z.object({ name: z.string().trim().max(200) });
