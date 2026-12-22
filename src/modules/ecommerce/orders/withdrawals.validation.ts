import type { CollectionBeforeChangeHook, ValidationFieldError } from "payload";
import { ValidationError } from "payload";

import { DAY_MS } from "@/lib/clock";
import { relationId } from "@/lib/relations";
import type { Withdrawal } from "@/payload-types";

import { lastDeliveredAt } from "./shipments.server";
import { WITHDRAWAL_DAYS } from "./withdrawal-period";

// A Withdrawal belongs to a Delivered Order, covers only that Order's Pieces, and is notified
// within 14 days of its last Shipment's delivery
export const checkWithdrawal: CollectionBeforeChangeHook<Withdrawal> = async ({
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

    const deliveredAt = await lastDeliveredAt(req.payload, order.id);
    const { notifiedAt } = withdrawal;

    if (
      deliveredAt !== null &&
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
