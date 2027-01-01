import type { CaptureResult, PostHog } from "posthog-js";

import { FAULT_MESSAGE } from "@/modules/system/errors/fault";

import type { AnalyticsEvents, SignInMethod } from "./analytics-events";
import { withoutPrivateLinks } from "./private-urls";

/** Where events go. The token is public: it can only send events. */
export interface AnalyticsProject {
  token: string;
  host: string;
}

/** The Customer who is signed in. */
export interface AnalyticsCustomer {
  id: string;
  /** Whether they opened their Account just now. */
  isNew: boolean;
}

let posthog: PostHog | undefined;
let allowed = false;

// Whether events can be sent. Until PostHog has loaded, allowed ones wait here.
let running = false;
let waiting: ((client: PostHog) => void)[] = [];

// In session storage, as signing in with Google and paying leave the page
const SIGN_IN_KEY = "analytics:sign-in";
const CAPTURED_KEY = "analytics:captured";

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

/** Sends one of the shop's own events, if the visitor allows analytics. */
export function capture<Name extends keyof AnalyticsEvents>(
  event: Name,
  properties: AnalyticsEvents[Name]
) {
  if (!allowed) {
    return;
  }

  if (running) {
    posthog?.capture(event, properties);
  } else {
    const timestamp = new Date();

    waiting.push((client) => {
      client.capture(event, properties, { timestamp });
    });
  }
}

/** The same, but not again for the same `key`, such as when its page is reloaded. */
export function captureOnce<Name extends keyof AnalyticsEvents>(
  key: string,
  event: Name,
  properties: AnalyticsEvents[Name]
) {
  const captured = `${event} ${key}`;

  if (allowed && sessionStorage.getItem(CAPTURED_KEY) !== captured) {
    sessionStorage.setItem(CAPTURED_KEY, captured);
    capture(event, properties);
  }
}

/**
 * Notes how someone is signing in. The event follows once they are known to be signed in, so it
 * belongs to their Account, and Google has sent them back.
 */
export function noteSignIn(method: SignInMethod) {
  if (allowed) {
    sessionStorage.setItem(SIGN_IN_KEY, method);
  }
}

function captureSignIn({ isNew }: AnalyticsCustomer) {
  const method = sessionStorage.getItem(SIGN_IN_KEY);
  sessionStorage.removeItem(SIGN_IN_KEY);

  if (method === "email" || method === "google") {
    capture("account:sign_in", {
      sign_in_method: method,
      is_new_account: isNew,
    });
  }
}

/** Stops PostHog and deletes what it stored, when the visitor refuses analytics after all. */
export function stopAnalytics() {
  allowed = false;
  running = false;
  waiting = [];
  sessionStorage.removeItem(SIGN_IN_KEY);
  sessionStorage.removeItem(CAPTURED_KEY);
  posthog?.opt_out_capturing();
  posthog?.set_config({ disable_persistence: true });
}

/**
 * Starts PostHog once the visitor has agreed to analytics. Until then nothing of it is loaded: even
 * opted out, it would store an id and contact PostHog.
 */
export async function startAnalytics(
  { token, host }: AnalyticsProject,
  customer: AnalyticsCustomer | null
) {
  allowed = true;

  const client = await loadPostHog();

  // They changed their mind while it was loading
  if (!allowed) {
    return;
  }

  if (client === null) {
    stopAnalytics();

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

  if (customer !== null) {
    client.identify(customer.id);
  } else if (client._isIdentified()) {
    // Signed out: whoever comes next on this device is someone else
    client.reset();
  }

  running = true;

  for (const send of waiting) {
    send(client);
  }

  waiting = [];

  if (customer !== null) {
    captureSignIn(customer);
  }
}

/** Reports an error that an error page caught, which PostHog doesn't see by itself. */
export function reportError(error: Error) {
  // The server has already reported its own faults
  if (error.message !== FAULT_MESSAGE) {
    posthog?.captureException(error);
  }
}
