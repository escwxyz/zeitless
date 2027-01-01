import type { CollectionConfig } from "payload";

import { chargedAmountField } from "@/modules/ecommerce/commerce/commerce.field";
import { optionalAddressField } from "@/modules/ecommerce/shipping/address.field";
import { COUNTRY_OPTIONS } from "@/modules/ecommerce/shipping/countries";
import { isStaff, nobody } from "@/modules/system/auth/auth.access";

import { CHECKOUT_STATE_LABELS, CHECKOUT_STATES } from "./checkout-state";
import { chargedLineFields, pricingFields } from "./checkout.field";

// One attempt by a Customer to pay for every Piece in their Cart. Written only by the commerce
// module; Staff can look at them to follow what happened to a payment.
export const Checkouts: CollectionConfig = {
  slug: "checkouts",
  admin: {
    group: "Sales",
    useAsTitle: "email",
    defaultColumns: [
      "email",
      "state",
      "currency",
      "holdExpiresAt",
      "createdAt",
    ],
  },
  access: {
    read: isStaff,
    create: nobody,
    update: nobody,
    delete: nobody,
  },
  versions: false,
  // Every minute the shop looks for the few that ended without being released, among every Checkout
  // there ever was
  indexes: [{ fields: ["releasedAt", "updatedAt"] }],
  fields: [
    {
      // Chosen by the commerce module, which names the Checkout to the Customer's coordinator
      // before it writes it
      name: "id",
      type: "text",
      required: true,
      admin: { hidden: true },
    },
    {
      name: "state",
      type: "select",
      required: true,
      defaultValue: "active",
      index: true,
      options: CHECKOUT_STATES.map((value) => ({
        label: CHECKOUT_STATE_LABELS[value],
        value,
      })),
      admin: { position: "sidebar" },
    },
    {
      name: "holdExpiresAt",
      type: "date",
      required: true,
      admin: {
        position: "sidebar",
        date: { pickerAppearance: "dayAndTime" },
      },
    },
    {
      // Set once the Checkout's Holds are released and its Pieces moved on, in the same
      // transaction as that move, so cleanup interrupted after the Checkout ended is resumed.
      name: "releasedAt",
      type: "date",
      admin: {
        position: "sidebar",
        readOnly: true,
        date: { pickerAppearance: "dayAndTime" },
      },
    },
    {
      name: "releaseBlocked",
      type: "checkbox",
      defaultValue: false,
      admin: {
        readOnly: true,
        description:
          "Reconcile historical Hold ownership before releasing this Checkout.",
      },
    },
    { name: "email", type: "email", index: true },
    {
      name: "account",
      type: "relationship",
      relationTo: "customers",
      index: true,
    },
    ...pricingFields(),
    { name: "lines", type: "array", required: true, fields: chargedLineFields },
    {
      type: "row",
      fields: [
        {
          name: "country",
          type: "select",
          required: true,
          options: COUNTRY_OPTIONS,
          admin: { width: "25%", description: "Where the Customer ships to." },
        },
        {
          name: "shippingZone",
          type: "relationship",
          relationTo: "shipping-zones",
          required: true,
          admin: { width: "25%" },
        },
        chargedAmountField({
          name: "shippingAmount",
          label: "Shipping Rate charged",
          required: true,
          admin: { width: "25%" },
        }),
        chargedAmountField({
          name: "total",
          required: true,
          admin: { width: "25%" },
        }),
      ],
    },
    {
      // Where the Customer asked for the Order to go, in the `country` above. Empty on Checkouts
      // from when Stripe's page still asked for it.
      name: "shippingAddress",
      type: "group",
      admin: { readOnly: true },
      fields: [
        { name: "name", type: "text" },
        { name: "line1", type: "text" },
        { name: "line2", type: "text" },
        {
          type: "row",
          fields: [
            { name: "postalCode", type: "text" },
            { name: "city", type: "text" },
            { name: "region", type: "text" },
          ],
        },
      ],
    },
    optionalAddressField({
      name: "invoiceAddress",
      admin: {
        readOnly: true,
        description: "Empty when it is the shipping address.",
      },
    }),
    {
      // A hash of the token in the link that abandons this Checkout from Stripe's page
      name: "abandonTokenHash",
      type: "text",
      access: { read: () => false },
      admin: { hidden: true },
    },
    {
      name: "stripeSessionId",
      type: "text",
      unique: true,
      admin: { position: "sidebar" },
    },
    {
      name: "order",
      type: "relationship",
      relationTo: "orders",
      admin: { position: "sidebar" },
    },
  ],
};
