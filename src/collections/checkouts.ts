import type { CollectionConfig, Field, FieldBase } from "payload";

import { CURRENCIES } from "@/commerce/currencies";
import { chargedAmountField, moneyField } from "@/commerce/fields";
import { CHECKOUT_STATE_LABELS, CHECKOUT_STATES } from "@/commerce/order-state";
import { isStaff, nobody } from "@/lib/auth/access";

/** What a Checkout or Order charges for one Piece, fixed when the Checkout starts. */
export const chargedLineFields: Field[] = [
  {
    name: "piece",
    type: "relationship",
    relationTo: "pieces",
    required: true,
  },
  chargedAmountField({ name: "amount", required: true }),
  moneyField({
    name: "baseAmount",
    label: "Amount in EUR",
    required: true,
    admin: {
      readOnly: true,
      description: "The amount in EUR cents, for the Margin Scheme.",
    },
  }),
];

/** The currency and Exchange Rate a Checkout or Order is priced at. */
export function pricingFields(
  extra: Pick<FieldBase, "access" | "admin"> = {}
): Field[] {
  return [
    {
      type: "row",
      fields: [
        {
          ...extra,
          name: "currency",
          type: "select",
          required: true,
          options: [...CURRENCIES],
          admin: { ...extra.admin, width: "50%" },
        },
        {
          ...extra,
          name: "exchangeRate",
          type: "number",
          required: true,
          admin: {
            ...extra.admin,
            width: "50%",
            description:
              "1 for EUR; otherwise the rate in force when the Checkout started.",
          },
        },
      ],
    },
  ];
}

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
  fields: [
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
    { name: "email", type: "email", index: true },
    {
      name: "account",
      type: "relationship",
      relationTo: "users",
      index: true,
    },
    ...pricingFields(),
    { name: "lines", type: "array", required: true, fields: chargedLineFields },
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
