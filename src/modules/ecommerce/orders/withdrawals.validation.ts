import type { CollectionBeforeChangeHook, ValidationFieldError } from "payload";
import { ValidationError } from "payload";

import { relationId } from "@/lib/relations";
import type { Withdrawal } from "@/payload-types";

import { lastDeliveredAt } from "./shipments.server";
import { isPastWithdrawal, WITHDRAWAL_DAYS } from "./withdrawal-period";
import { returnedPieces, withdrawalsOf } from "./withdrawal-view.server";

const isSet = (value: string | null | undefined) => (value ?? "") !== "";

// A Withdrawal covers only its Order's Pieces, each once, and is notified within 14 days of the
// last Shipment's delivery. Its Pieces can only come back once the whole Order has left: before
// that, Staff cancel the Order.
export const checkWithdrawal: CollectionBeforeChangeHook<Withdrawal> = async ({
  data,
  operation,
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
    if (operation === "create" && order.state === "cancelled") {
      errors.push({
        path: "order",
        message: "A Cancelled Order is already refunded in full.",
      });
    }

    if (
      isSet(withdrawal.receivedAt) &&
      !isSet(withdrawal.refundedAt) &&
      order.state !== "shipped" &&
      order.state !== "delivered"
    ) {
      errors.push({
        path: "receivedAt",
        message:
          "Its Pieces can only come back once the whole Order was sent. Cancel the Order instead.",
      });
    }

    const deliveredAt = await lastDeliveredAt(req.payload, order.id);
    const { notifiedAt } = withdrawal;

    if (
      order.state === "delivered" &&
      deliveredAt !== null &&
      notifiedAt !== undefined &&
      isPastWithdrawal(deliveredAt, new Date(notifiedAt))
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

    const others = await withdrawalsOf(req.payload, order.id);

    const elsewhere = new Set(
      others.filter(({ id }) => id !== originalDoc?.id).flatMap(returnedPieces)
    );

    if (returned.some((piece) => piece !== undefined && elsewhere.has(piece))) {
      errors.push({
        path: "pieces",
        message: "Another Withdrawal of this Order already has this Piece.",
      });
    }
  }

  if (errors.length > 0) {
    throw new ValidationError({ collection: "withdrawals", errors, req });
  }

  return data;
};
