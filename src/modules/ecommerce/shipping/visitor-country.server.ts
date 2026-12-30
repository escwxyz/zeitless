import { getCookie, getRequest } from "@tanstack/react-start/server";

import { isCountryCode } from "./countries";
import type { CountryCode } from "./countries";

/**
 * Where the visitor wants Orders shipped: the country they chose, else the one Cloudflare places
 * their connection in. Null when neither is known, such as over Tor.
 */
export function visitorCountry(): CountryCode | null {
  return (
    [getCookie("country"), getRequest().cf?.country].find(
      (code): code is CountryCode =>
        typeof code === "string" && isCountryCode(code)
    ) ?? null
  );
}
