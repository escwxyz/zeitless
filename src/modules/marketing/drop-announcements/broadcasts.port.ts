export interface Broadcast {
  /** What Staff see it as at the provider. */
  name: string;
  subject: string;
  html: string;
  text: string;
}

/**
 * `unsent` is certain, so it can be tried again. `unknown` isn't: it may have reached every
 * Subscriber.
 */
export type BroadcastOutcome =
  | { result: "sent"; id: string }
  | { result: "unsent" | "unknown" };

/** Sends one email to every Subscriber who still wants Drop Announcements. */
export interface Broadcasts {
  send: (broadcast: Broadcast) => Promise<BroadcastOutcome>;
}
