import { env } from "cloudflare:workers";

import type { AnalyticsProject } from "./analytics";

/** The PostHog project, or `null` without a token, which turns analytics off. */
export function analyticsProject(): AnalyticsProject | null {
  const token: string = env.POSTHOG_PROJECT_TOKEN;

  return token === "" ? null : { token, host: env.POSTHOG_HOST };
}
