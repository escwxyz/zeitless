import { env } from "cloudflare:workers";
import { z } from "zod";

import type { HumanCheckAction } from "./human-check";

const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TIMEOUT_MS = 10_000;
const MAX_TOKEN_LENGTH = 2048;

const verdict = z.object({
  success: z.boolean(),
  action: z.string().optional(),
  hostname: z.string().optional(),
});

/** This site's own hostname, the only one a token may come from. */
export const siteHostname = () => new URL(env.BETTER_AUTH_URL).hostname;

/** Off without a secret, except in production, where every check then fails. */
export const isHumanCheckOn = () =>
  (env.TURNSTILE_SECRET ?? "") !== "" || process.env.NODE_ENV === "production";

/** The key the forms' widget needs, or `null` when there is nothing to check. */
export const turnstileSiteKey = (): string | null =>
  isHumanCheckOn() ? env.TURNSTILE_SITE_KEY : null;

/** Asks Turnstile whether a token is good for this action, here. Each token works once. */
export async function verifyToken(
  token: string,
  action: HumanCheckAction,
  { secret, remoteIp }: { secret: string; remoteIp?: string }
): Promise<boolean> {
  if (secret === "" || token === "" || token.length > MAX_TOKEN_LENGTH) {
    return false;
  }

  const body = new URLSearchParams({ secret, response: token });

  if (remoteIp !== undefined) {
    body.set("remoteip", remoteIp);
  }

  try {
    const response = await fetch(SITEVERIFY, {
      method: "POST",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body,
    });

    if (!response.ok) {
      throw new Error(`Turnstile answered with ${response.status}`);
    }

    const result = verdict.parse(await response.json());

    return (
      result.success &&
      result.action === action &&
      result.hostname === siteHostname()
    );
  } catch (error) {
    console.error("Could not verify Turnstile token", action, error);

    return false;
  }
}

/** Whether to go on with a request that came with this token. */
export async function isHuman(
  token: string,
  action: HumanCheckAction,
  remoteIp?: string
): Promise<boolean> {
  return (
    !isHumanCheckOn() ||
    (await verifyToken(token, action, {
      secret: env.TURNSTILE_SECRET ?? "",
      remoteIp,
    }))
  );
}
