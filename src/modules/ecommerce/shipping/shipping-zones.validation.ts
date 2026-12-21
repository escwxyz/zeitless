import type {
  CollectionBeforeChangeHook,
  ValidationFieldError,
  Where,
} from "payload";
import { ValidationError } from "payload";

import type { ShippingZone } from "@/payload-types";

// Every destination country belongs to at most one Shipping Zone, and at most one zone is the
// rest of the world, which covers every country no other zone names.
export const checkCoverage: CollectionBeforeChangeHook<ShippingZone> = async ({
  data,
  operation,
  originalDoc,
  req,
}) => {
  const zone: Partial<ShippingZone> = { ...originalDoc, ...data };
  const restOfWorld = zone.restOfWorld === true;

  // On update, compare against every other zone
  const others: Where =
    operation === "update" && originalDoc !== undefined
      ? { id: { not_equals: originalDoc.id } }
      : {};

  const errors: ValidationFieldError[] = [];

  if (restOfWorld) {
    const { totalDocs } = await req.payload.count({
      collection: "shipping-zones",
      where: { and: [others, { restOfWorld: { equals: true } }] },
      overrideAccess: true,
      req,
    });

    if (totalDocs > 0) {
      errors.push({
        path: "restOfWorld",
        message: "Another Shipping Zone already covers the rest of the world.",
      });
    }
  }

  // The rest of the world names no countries of its own
  const countries = restOfWorld ? [] : (zone.countries ?? []);

  if (countries.length > 0) {
    const { docs } = await req.payload.find({
      collection: "shipping-zones",
      where: { and: [others, { countries: { in: countries } }] },
      depth: 0,
      pagination: false,
      overrideAccess: true,
      req,
    });

    const taken = docs.flatMap((other) =>
      (other.countries ?? [])
        .filter((code) => countries.includes(code))
        .map((code) => `${code} (${other.name})`)
    );

    if (taken.length > 0) {
      errors.push({
        path: "countries",
        message: `Already in another Shipping Zone: ${taken.join(", ")}.`,
      });
    }
  }

  if (!restOfWorld && countries.length === 0) {
    errors.push({
      path: "countries",
      message: "Choose countries, or make this zone the rest of the world.",
    });
  }

  if (errors.length > 0) {
    throw new ValidationError({ collection: "shipping-zones", errors, req });
  }

  data.countries = countries;

  return data;
};
