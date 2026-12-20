import type {
  CollectionBeforeChangeHook,
  CollectionConfig,
  ValidationFieldError,
} from "payload";
import { ValidationError } from "payload";

import { chargedAmountField, writtenByCommerce } from "@/commerce/fields";
import { relationId } from "@/commerce/relations";
import { isAdmin, isStaff } from "@/lib/auth/access";
import type { Withdrawal } from "@/payload-types";

const WITHDRAWAL_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

// A Withdrawal belongs to a Delivered Order, covers only that Order's Pieces, and is notified
// within 14 days of delivery
const checkWithdrawal: CollectionBeforeChangeHook<Withdrawal> = async ({
  data,
  originalDoc,
  req,
}) => {
  const withdrawal: Partial<Withdrawal> = { ...originalDoc, ...data };
  const errors: ValidationFieldError[] = [];
  const orderId = relationId(withdrawal.order);

  const order =
    orderId === undefined
      ? null
      : await req.payload.findByID({
          collection: "orders",
          id: orderId,
          depth: 0,
          overrideAccess: true,
          req,
        });

  if (order === null) {
    errors.push({ path: "order", message: "Choose the Order this is for." });
  } else {
    if (order.state !== "delivered") {
      errors.push({
        path: "order",
        message: "Only a Delivered Order can have a Withdrawal.",
      });
    }

    const deliveredAt = order.shipment?.deliveredAt;
    const { notifiedAt } = withdrawal;

    if (
      deliveredAt !== null &&
      deliveredAt !== undefined &&
      notifiedAt !== undefined &&
      new Date(notifiedAt).getTime() - new Date(deliveredAt).getTime() >
        WITHDRAWAL_DAYS * DAY_MS
    ) {
      errors.push({
        path: "notifiedAt",
        message: `This is more than ${WITHDRAWAL_DAYS} days after delivery.`,
      });
    }

    const orderPieces = new Set(
      order.lines.map(({ piece }) => relationId(piece))
    );

    const returned = (withdrawal.pieces ?? []).map(({ piece }) =>
      relationId(piece)
    );

    if (returned.some((piece) => !orderPieces.has(piece))) {
      errors.push({
        path: "pieces",
        message: "Every returned Piece must come from this Order.",
      });
    }

    if (new Set(returned).size !== returned.length) {
      errors.push({
        path: "pieces",
        message: "Each Piece can be listed once.",
      });
    }
  }

  if (errors.length > 0) {
    throw new ValidationError({ collection: "withdrawals", errors, req });
  }

  return data;
};

// A Customer's statutory return of Pieces from a Delivered Order. Staff record it; refunding
// it and putting its Pieces back on sale belong to the commerce module.
export const Withdrawals: CollectionConfig = {
  slug: "withdrawals",
  admin: {
    group: "Sales",
    useAsTitle: "id",
    defaultColumns: ["order", "notifiedAt", "receivedAt", "refundAmount"],
  },
  access: {
    read: isStaff,
    create: isStaff,
    update: isStaff,
    delete: isAdmin,
  },
  hooks: {
    beforeChange: [checkWithdrawal],
  },
  fields: [
    {
      name: "order",
      type: "relationship",
      relationTo: "orders",
      required: true,
      index: true,
      filterOptions: { state: { equals: "delivered" } },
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
                description: "Decide once the Piece is back and checked.",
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
    { name: "note", type: "textarea" },
  ],
};
