import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { CURRENCIES } from "@/modules/ecommerce/pricing/currencies";

import { countryCode } from "./shipping.schema";

/** Remembers where the visitor wants Orders shipped, and the currency they want to pay in. */
export const setDestination = createServerFn({ method: "POST" })
  .validator(z.object({ country: countryCode, currency: z.enum(CURRENCIES) }))
  .handler(async ({ data: { country, currency } }) => {
    const { readConsent, rememberPreference } =
      await import("@/modules/system/consent/consent.server");

    const consent = readConsent();

    rememberPreference("country", country, consent);
    rememberPreference("currency", currency, consent);
  });
