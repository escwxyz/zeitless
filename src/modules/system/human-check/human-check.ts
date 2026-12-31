/** What a visitor proves they are human for. Turnstile ties each token to one of these. */
export type HumanCheckAction =
  | "news-sign-up"
  | "drop-reminder"
  | "sign-in-code"
  | "chat"
  | "withdrawal";

export const HUMAN_CHECK_FAILED =
  "We couldn't check that you're human. Reload the page and try again.";
