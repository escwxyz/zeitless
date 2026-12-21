import type { BasePayload, RequestContext } from "payload";

import type { Currency } from "@/modules/ecommerce/pricing/currencies";
import { convertedPrice } from "@/modules/ecommerce/pricing/prices";

import { EU_COUNTRIES } from "./countries";

export const dutiesOnDelivery = (country: string) => !EU_COUNTRIES.has(country);

/** Resolve the destination alongside the Exchange Rate. Only Checkout needs the zone ID. */
export async function shippingFor(
  payload: BasePayload,
  country: string,
  access: { overrideAccess: boolean; context?: RequestContext }
) {
  const { docs } = await payload.find({
    collection: "shipping-zones",
    where: {
      or: [{ countries: { in: [country] } }, { restOfWorld: { equals: true } }],
    },
    depth: 0,
    pagination: false,
    ...access,
  });

  const zone =
    docs.find((candidate) =>
      (candidate.countries ?? []).some((code) => code === country)
    ) ?? docs.find((candidate) => candidate.restOfWorld === true);

  if (zone === undefined) {
    return null;
  }

  return {
    id: zone.id,
    quote({ currency, rate }: { currency: Currency; rate: number }) {
      return {
        zone: zone.name,
        shipping: {
          amount: convertedPrice(zone.shippingRate, currency, rate),
          currency,
        },
        dutiesOnDelivery: dutiesOnDelivery(country),
      };
    },
  };
}
