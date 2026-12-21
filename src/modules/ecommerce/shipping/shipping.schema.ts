import { z } from "zod";

import { isCountryCode } from "./countries";

/** A country the shop ships to. */
export const countryCode = z.string().refine(isCountryCode, {
  error: "Choose a country.",
});
