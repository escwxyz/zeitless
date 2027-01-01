import type { CaptureResult, PostHog } from "posthog-js";

import { FAULT_MESSAGE } from "@/modules/system/errors/fault";

import { withoutPrivateLinks } from "./private-urls";

/** Where events go. The token is public: it can only send events. */
export interface AnalyticsProject {
  token: string;
  host: string;
}

let posthog: PostHog | undefined;
let allowed = false;

function hidePrivateLinks(event: CaptureResult | null): CaptureResult | null {
  if (event === null) {
    return null;
  }

  const { $set, $set_once: setOnce, properties } = event;

  const hidden: CaptureResult = {
    ...event,
    properties: withoutPrivateLinks(properties),
  };

  if ($set !== undefined) {
    hidden.$set = withoutPrivateLinks($set);
  }

  if (setOnce !== undefined) {
    hidden.$set_once = withoutPrivateLinks(setOnce);
  }

  return hidden;
}

async function loadPostHog(): Promise<PostHog | null> {
  try {
    const { default: client } = await import("posthog-js");

    return client;
  } catch (error) {
    // By an extension, for example. The shop works without it.
    console.error("Could not load analytics", error);

    return null;
  }
}

/**
 * Starts PostHog once the visitor has agreed to analytics. Until then nothing of it is loaded: even
 * opted out, it would store an id and contact PostHog.
 */
export async function startAnalytics(
  { token, host }: AnalyticsProject,
  customerId: string | null
) {
  allowed = true;

  const client = await loadPostHog();

  // Blocked, or they changed their mind while it was loading
  if (client === null || !allowed) {
    return;
  }

  if (posthog === undefined) {
    client.init(token, {
      api_host: host,
      // The host is a proxy, so links to PostHog and its toolbar need the real address
      ui_host: "https://eu.posthog.com",
      defaults: "2026-08-30",
      before_send: hidePrivateLinks,
      // Clicks there come with the text of what was clicked, which can be personal
      autocapture: { url_ignorelist: [/\/(?:account|orders)(?:[/?#]|$)/u] },
      capture_exceptions: true,
      capture_heatmaps: true,
      // Recordings would show names and addresses. Heatmaps don't need them.
      disable_session_recording: true,
    });
    posthog = client;
  }

  // Also after an earlier visit that ended with a refusal, which PostHog remembers
  if (client.has_opted_out_capturing()) {
    client.set_config({ disable_persistence: false });
    client.opt_in_capturing({ captureEventName: false });
  }

  if (customerId !== null) {
    client.identify(customerId);
  } else if (client._isIdentified()) {
    // Signed out: whoever comes next on this device is someone else
    client.reset();
  }
}

/** Stops PostHog and deletes what it stored, when the visitor refuses analytics after all. */
export function stopAnalytics() {
  allowed = false;
  posthog?.opt_out_capturing();
  posthog?.set_config({ disable_persistence: true });
}

/** Reports an error that an error page caught, which PostHog doesn't see by itself. */
export function reportError(error: Error) {
  // The server has already reported its own faults
  if (error.message !== FAULT_MESSAGE) {
    posthog?.captureException(error);
  }
}
