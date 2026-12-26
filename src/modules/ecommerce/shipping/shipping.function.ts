import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { COUNTRY_OPTIONS } from "./countries";
import { countryCode } from "./shipping.schema";

/** The countries the shop ships to, for the Cart. */
export const getCountries = createServerFn({ method: "GET" }).handler(
  () => COUNTRY_OPTIONS
);

/** The Shipping Rate for a country, in the visitor's currency, once they've said where. */
export const getShippingQuote = createServerFn({ method: "GET" })
  .validator(z.object({ country: countryCode }))
  .handler(async ({ data: { country } }) => {
    const [
      { shopPayload },
      { asVisitor },
      { visitorCurrency },
      { shippingFor },
    ] = await Promise.all([
      import("@/lib/payload.server"),
      import("@/lib/visitor.access"),
      import("@/modules/ecommerce/pricing/visitor-currency.server"),
      import("./shipping-zones.server"),
    ]);

    const payload = await shopPayload();

    const [pricing, zone] = await Promise.all([
      visitorCurrency(payload),
      shippingFor(payload, country, asVisitor),
    ]);

    return zone?.quote(pricing) ?? null;
  });

export type ShippingQuote = Awaited<ReturnType<typeof getShippingQuote>>;
