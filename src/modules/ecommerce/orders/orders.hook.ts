import type { FieldHook } from "payload";

import { relationId } from "@/lib/relations";
import type { Order } from "@/payload-types";

import { shippedPieces } from "./shipments.server";

/**
 * The Order's Pieces not yet in a sent Shipment, for Staff packing it. Only a Confirmed Order can
 * be partly shipped: a Paid one has sent nothing, and later states have nothing left to send.
 */
export const listPiecesToSend: FieldHook<Order> = async ({ data, req }) => {
  if (data?.id === undefined || data.lines === undefined) {
    return [];
  }

  const pieces = data.lines.map(({ piece }) => relationId(piece)!);

  if (data.state === "paid") {
    return pieces;
  }

  if (data.state !== "confirmed") {
    return [];
  }

  const shipped = await shippedPieces(req.payload, data.id);

  return pieces.filter((piece) => !shipped.has(piece));
};
