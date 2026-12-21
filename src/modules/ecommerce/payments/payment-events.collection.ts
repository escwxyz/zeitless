import type { CollectionConfig } from "payload";

import { isStaff, nobody } from "@/modules/system/auth/auth.access";

// Every Stripe event the shop has handled, by its ID, so a repeated delivery has no further
// effect. Written only by the commerce module.
export const PaymentEvents: CollectionConfig = {
  slug: "payment-events",
  admin: {
    group: "Sales",
    useAsTitle: "eventId",
    defaultColumns: ["eventId", "type", "outcome", "createdAt"],
  },
  access: {
    read: isStaff,
    create: nobody,
    update: nobody,
    delete: nobody,
  },
  versions: false,
  fields: [
    { name: "eventId", type: "text", required: true, unique: true },
    { name: "type", type: "text", required: true },
    {
      name: "outcome",
      type: "text",
      admin: { description: "What the shop did with the event." },
    },
    { name: "checkout", type: "relationship", relationTo: "checkouts" },
  ],
};
