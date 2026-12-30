import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { countryCode } from "./shipping.schema";

/** Remembers where the visitor wants Orders shipped. A currency they chose stays as it is. */
export const setDestination = createServerFn({ method: "POST" })
  .validator(z.object({ country: countryCode }))
  .handler(async ({ data: { country } }) => {
    const { readConsent, rememberPreference } =
      await import("@/modules/system/consent/consent.server");

    rememberPreference("country", country, readConsent());
  });
