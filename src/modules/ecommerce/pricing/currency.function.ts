import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { CURRENCIES } from "./currencies";

/** Remembers the visitor's chosen currency, for as long as their cookie choice allows. */
export const setCurrency = createServerFn({ method: "POST" })
  .validator(z.object({ currency: z.enum(CURRENCIES) }))
  .handler(async ({ data: { currency } }) => {
    const { readConsent, rememberPreference } =
      await import("@/modules/system/consent/consent.server");

    rememberPreference("currency", currency, readConsent());
  });
