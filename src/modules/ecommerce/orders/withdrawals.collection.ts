import type { CollectionConfig } from "payload";

import {
  chargedAmountField,
  writtenByCommerce,
} from "@/modules/ecommerce/commerce/commerce.field";
import { isAdmin, isStaff } from "@/modules/system/auth/auth.access";

import { settleOnReceipt } from "./withdrawals.hook";
import { checkWithdrawal } from "./withdrawals.validation";

// A Customer's statutory return of Pieces. The Customer sends it on the website, or Staff record
// one that reached them another way. Refunding it and putting its Pieces back on sale belong to
// the commerce module.
export const Withdrawals: CollectionConfig = {
  slug: "withdrawals",
  admin: {
    group: "Sales",
    useAsTitle: "id",
    defaultColumns: [
      "order",
      "customerName",
      "notifiedAt",
      "receivedAt",
      "refundAmount",
    ],
  },
  access: {
    read: isStaff,
    create: isStaff,
    update: isStaff,
    delete: isAdmin,
  },
  hooks: {
    beforeChange: [checkWithdrawal],
    afterChange: [settleOnReceipt],
  },
  versions: false,
  fields: [
    {
      name: "order",
      type: "relationship",
      relationTo: "orders",
      required: true,
      index: true,
      filterOptions: { state: { not_equals: "cancelled" } },
    },
    {
      name: "customerName",
      type: "text",
      access: writtenByCommerce,
      admin: {
        readOnly: true,
        condition: ({ customerName }) => (customerName ?? "") !== "",
        description:
          "Sent by the Customer on the website, under this name. If the Order hasn't left yet, cancel it instead of entering a return here.",
      },
    },
    {
      type: "row",
      fields: [
        {
          name: "notifiedAt",
          type: "date",
          required: true,
          admin: {
            width: "50%",
            description: "When the Customer told us they are withdrawing.",
          },
        },
        {
          name: "receivedAt",
          type: "date",
          admin: {
            width: "50%",
            description: "When the returned Pieces arrived back.",
          },
        },
      ],
    },
    {
      name: "pieces",
      type: "array",
      required: true,
      minRows: 1,
      labels: { singular: "Returned Piece", plural: "Returned Pieces" },
      fields: [
        {
          type: "row",
          fields: [
            {
              name: "piece",
              type: "relationship",
              relationTo: "pieces",
              required: true,
              admin: { width: "50%" },
            },
            {
              name: "outcome",
              type: "select",
              options: [
                { label: "Back on sale (Available)", value: "available" },
                { label: "Not sellable (Retired)", value: "retired" },
              ],
              admin: {
                width: "50%",
                description:
                  "Decide once the Piece is back and checked, before entering when it was received.",
              },
            },
          ],
        },
      ],
    },
    {
      type: "row",
      fields: [
        {
          name: "deduction",
          type: "number",
          min: 0,
          admin: {
            step: 1,
            width: "50%",
            description:
              "For loss in value beyond trying the Piece on, in cents of the Order's currency.",
          },
        },
        chargedAmountField({
          name: "refundAmount",
          admin: { width: "50%" },
        }),
      ],
    },
    {
      name: "refundedAt",
      type: "date",
      access: writtenByCommerce,
      admin: { readOnly: true, position: "sidebar" },
    },
    {
      name: "refundsShipping",
      type: "checkbox",
      access: writtenByCommerce,
      admin: {
        readOnly: true,
        position: "sidebar",
        description:
          "Set on the Withdrawal that brings back the last of the Order's Pieces. Its refund includes the Shipping Rate.",
      },
    },
    {
      // When the Customer and Staff were emailed about a Withdrawal sent on the website. Until
      // then, the scheduled work tries again.
      name: "announcedAt",
      type: "date",
      access: writtenByCommerce,
      admin: { hidden: true },
    },
    { name: "note", type: "textarea" },
  ],
};
