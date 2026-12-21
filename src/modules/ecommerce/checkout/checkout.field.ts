import type { Field, FieldBase } from "payload";

import {
  chargedAmountField,
  moneyField,
} from "@/modules/ecommerce/commerce/commerce.field";
import { CURRENCIES } from "@/modules/ecommerce/pricing/currencies";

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
