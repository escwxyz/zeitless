import { z } from "zod";

import {
  EU_COUNTRIES,
  isCountryCode,
} from "@/modules/ecommerce/shipping/countries";

const REGION_REQUIRED: ReadonlySet<string> = new Set(["AU", "CA", "US"]);

// Ireland's Eircode is optional in practice, and many countries elsewhere have no postal codes
const POSTAL_CODE_REQUIRED: ReadonlySet<string> = new Set(
  [...EU_COUNTRIES, "AU", "CA", "CH", "GB", "JP", "NO", "US"].filter(
    (country) => country !== "IE"
  )
);

export const needsRegion = (country: string) => REGION_REQUIRED.has(country);

export const needsPostalCode = (country: string) =>
  POSTAL_CODE_REQUIRED.has(country);

const required = (error: string) =>
  z.string().trim().min(1, { error }).max(200, { error: "That is too long." });

const optional = z
  .string()
  .trim()
  .max(200, { error: "That is too long." })
  .transform((value) => (value === "" ? undefined : value));

/** Who the Order is for and where it ships, as the Cart's form and the server both check it. */
export const deliverySchema = z
  .object({
    email: z.email({ error: "Enter your email address." }),
    name: required("Enter the recipient's full name."),
    line1: required("Enter a street and house number."),
    line2: optional,
    postalCode: optional,
    city: required("Enter a city."),
    region: optional,
    country: z.string().refine(isCountryCode, { error: "Choose a country." }),
  })
  .superRefine(({ country, postalCode, region }, context) => {
    if (postalCode === undefined && needsPostalCode(country)) {
      context.addIssue({
        code: "custom",
        path: ["postalCode"],
        message: "Enter a postal code.",
      });
    }

    if (region === undefined && needsRegion(country)) {
      context.addIssue({
        code: "custom",
        path: ["region"],
        message: "Enter a state or province.",
      });
    }
  });

/** What the Cart's form holds: plain text, before `deliverySchema` checks it. */
export type DeliveryInput = z.input<typeof deliverySchema>;
