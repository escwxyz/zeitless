import type { Properties } from "posthog-js";
import { z } from "zod";

// What follows opens an Order or a Conversation, confirms a sign-up or ends a Checkout for anyone
// who has the link. Signing in to follow one puts it in the address of the sign-in page.
const PRIVATE_PART =
  /(?<before>\/orders\/|\/chat\/|%2Fchat%2F|\/news\/confirm\/|[?&](?:checkout|session_id|token)=)[^/?#&"\\\s]+/gu;

const properties = z.record(z.string(), z.unknown());

/** Text without the secrets in the shop's links. */
export const withoutPrivateParts = (text: string): string =>
  text.replaceAll(PRIVATE_PART, "$<before>private");

/**
 * An event's properties without the secrets in the shop's links, wherever a URL appears: also in
 * nested values and, for heatmaps, in the names of properties.
 */
export function withoutPrivateLinks(event: Properties): Properties {
  return properties.parse(
    JSON.parse(withoutPrivateParts(JSON.stringify(event)))
  );
}
