import { z } from "zod";

import { isCountryCode } from "./countries";

/** A country the shop knows, whether or not it ships there. */
export const countryCode = z.string().refine(isCountryCode, {
  error: "Choose a country.",
});
