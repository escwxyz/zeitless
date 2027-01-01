import { z } from "zod";

import type { ShippingAddress } from "@/modules/ecommerce/payments/payment.port";

import { EU_COUNTRIES } from "./countries";
import type { CountryCode } from "./countries";
import { countryCode } from "./shipping.schema";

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

/** A Shipping or Invoice Address, as the storefront's forms and the server both check it. */
export const addressSchema = z
  .object({
    name: required("Enter a full name."),
    line1: required("Enter a street and house number."),
    line2: optional,
    postalCode: optional,
    city: required("Enter a city."),
    region: optional,
    country: countryCode,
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

/** What an address form holds: plain text, before `addressSchema` checks it. */
export type AddressInput = z.input<typeof addressSchema>;

/** An address that `addressSchema` has checked. */
export type Address = ShippingAddress & { country: CountryCode };

export const blankAddress = (country = ""): AddressInput => ({
  name: "",
  line1: "",
  line2: "",
  postalCode: "",
  city: "",
  region: "",
  country,
});

/** An address as a form holds it. */
export const addressInput = (address: Address): AddressInput => ({
  ...address,
  line2: address.line2 ?? "",
  postalCode: address.postalCode ?? "",
  region: address.region ?? "",
});

/** The two addresses an Account can keep. */
export const addressKind = z.enum(["shippingAddress", "invoiceAddress"]);

export type AddressKind = z.infer<typeof addressKind>;
