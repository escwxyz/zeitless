import type { BasePayload, RequestContext } from "payload";

import type { Currency } from "@/modules/ecommerce/pricing/currencies";
import type { Money } from "@/modules/ecommerce/pricing/money";
import { convertedPrice } from "@/modules/ecommerce/pricing/prices";

import { EU_COUNTRIES } from "./countries";

export const dutiesOnDelivery = (country: string) => !EU_COUNTRIES.has(country);

/** What a Customer sees of a Shipping Zone before saying where they are. */
export interface ShippingRateView {
  id: string;
  zone: string;
  carrier: string | null;
  rate: Money;
}

/** Every Shipping Zone's rate, cheapest first, with the rest of the world last. */
export async function shippingRates(
  payload: BasePayload,
  { currency, rate }: { currency: Currency; rate: number },
  access: { overrideAccess: boolean; context?: RequestContext }
): Promise<ShippingRateView[]> {
  const { docs } = await payload.find({
    collection: "shipping-zones",
    select: {
      name: true,
      carrier: true,
      shippingRate: true,
      restOfWorld: true,
    },
    depth: 0,
    pagination: false,
    ...access,
  });

  return docs
    .toSorted(
      (a, b) =>
        Number(a.restOfWorld === true) - Number(b.restOfWorld === true) ||
        a.shippingRate - b.shippingRate
    )
    .map(({ id, name, carrier, shippingRate }) => ({
      id,
      zone: name,
      carrier: carrier ?? null,
      rate: { amount: convertedPrice(shippingRate, currency, rate), currency },
    }));
}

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
