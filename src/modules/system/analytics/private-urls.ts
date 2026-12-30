import type { Properties } from "posthog-js";
import { z } from "zod";

// What follows opens an Order, confirms a sign-up or ends a Checkout for anyone who has the link
const PRIVATE_PART =
  /(?<before>\/orders\/|\/news\/confirm\/|[?&](?:checkout|session_id|token)=)[^/?#&"\\\s]+/gu;

const properties = z.record(z.string(), z.unknown());

/**
 * An event's properties without the secrets in the shop's links, wherever a URL appears: also in
 * nested values and, for heatmaps, in the names of properties.
 */
export function withoutPrivateLinks(event: Properties): Properties {
  return properties.parse(
    JSON.parse(
      JSON.stringify(event).replaceAll(PRIVATE_PART, "$<before>private")
    )
  );
}
