import type { CollectionConfig } from "payload";

import { moneyField } from "@/modules/ecommerce/commerce/commerce.field";
import { anyone, isAdmin, isStaff } from "@/modules/system/auth/auth.access";
import type { ShippingZone } from "@/payload-types";

import { COUNTRY_OPTIONS } from "./countries";
import { checkCoverage } from "./shipping-zones.validation";

// A group of destination countries that share one flat Shipping Rate per Order.
export const ShippingZones: CollectionConfig = {
  slug: "shipping-zones",
  admin: {
    group: "Settings",
    useAsTitle: "name",
    defaultColumns: ["name", "shippingRate", "restOfWorld"],
  },
  access: {
    read: anyone,
    create: isStaff,
    update: isStaff,
    delete: isAdmin,
  },
  hooks: {
    beforeChange: [checkCoverage],
  },
  versions: false,
  fields: [
    { name: "name", type: "text", required: true, unique: true },
    {
      name: "restOfWorld",
      type: "checkbox",
      defaultValue: false,
      admin: {
        position: "sidebar",
        description: "Covers every country no other Shipping Zone names.",
      },
    },
    {
      name: "countries",
      type: "select",
      hasMany: true,
      options: COUNTRY_OPTIONS,
      admin: {
        condition: (data: Partial<ShippingZone>) => data.restOfWorld !== true,
      },
    },
    moneyField({
      name: "shippingRate",
      label: "Shipping Rate",
      required: true,
    }),
    {
      name: "carrier",
      type: "text",
      defaultValue: "DHL",
      admin: { description: "Who usually carries Shipments to this zone." },
    },
  ],
};
