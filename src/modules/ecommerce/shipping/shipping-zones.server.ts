import type { BasePayload, RequestContext } from "payload";

import { asVisitor } from "@/lib/visitor.access";
import type { Currency } from "@/modules/ecommerce/pricing/currencies";
import type { Money } from "@/modules/ecommerce/pricing/money";
import { convertedPrice } from "@/modules/ecommerce/pricing/prices";
import { AN_HOUR, keep } from "@/modules/system/kept-data/kept-data.server";
import type { ShippingZone } from "@/payload-types";

import { COUNTRY_OPTIONS, EU_COUNTRIES } from "./countries";

export const dutiesOnDelivery = (country: string) => !EU_COUNTRIES.has(country);

/** Whether the shop ships to this zone. Staff can turn one off without deleting it. */
const isActive = ({ active }: Pick<ShippingZone, "active">) => active !== false;

// For showing rates and countries. Checkout reads its zone itself, with `shippingFor`.
const keptZones = keep(
  { of: ["shipping-zones"], atMost: AN_HOUR },
  async (payload) => {
    const { docs } = await payload.find({
      collection: "shipping-zones",
      select: {
        name: true,
        active: true,
        carrier: true,
        countries: true,
        shippingRate: true,
        restOfWorld: true,
      },
      depth: 0,
      pagination: false,
      ...asVisitor,
    });

    return docs;
  }
);

/** What a Customer sees of a Shipping Zone before saying where they are. */
export interface ShippingRateView {
  id: string;
  zone: string;
  carrier: string | null;
  rate: Money;
}

/** The rate of every Shipping Zone the shop ships to, cheapest first, with the rest of the world last. */
export async function shippingRates(
  payload: BasePayload,
  { currency, rate }: { currency: Currency; rate: number }
): Promise<ShippingRateView[]> {
  const zones = await keptZones(payload);

  return zones
    .filter(isActive)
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

/** The countries the shop ships to, by name, which is every country `shippingFor` has a zone for. */
export async function shippedCountries(payload: BasePayload) {
  const zones = await keptZones(payload);

  const zoneOf = new Map<string, Pick<ShippingZone, "active">>(
    zones.flatMap((zone) =>
      (zone.countries ?? []).map((code) => [code, zone] as const)
    )
  );

  const restOfWorld = zones.find((zone) => zone.restOfWorld === true);

  return COUNTRY_OPTIONS.filter(({ value }) => {
    const zone = zoneOf.get(value) ?? restOfWorld;

    return zone !== undefined && isActive(zone);
  });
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

  // A country belongs to the zone that names it even while that zone is off, so that turning a zone
  // off doesn't send its countries to the rest of the world
  const zone =
    docs.find((candidate) =>
      (candidate.countries ?? []).some((code) => code === country)
    ) ?? docs.find((candidate) => candidate.restOfWorld === true);

  if (zone === undefined || !isActive(zone)) {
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
