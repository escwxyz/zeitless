import type { BasePayload } from "payload";

import { relationId } from "@/lib/relations";
import type { Money } from "@/modules/ecommerce/pricing/money";
import { trackingUrl } from "@/modules/system/notifications/email-message";
import type { Order } from "@/payload-types";

import { ORDER_STATE_LABELS } from "./order-state";
import {
  piecesIn,
  sentShipments,
  UNKNOWN_PIECE_TITLE,
} from "./shipments.server";

/** An Order as its Customer sees it: no Stripe IDs, no Costs. */
export interface OrderView {
  orderNumber: string;
  state: Order["state"];
  stateLabel: string;
  paidAt: string;
  cancellationWindowClosesAt: string;
  cancellable: boolean;
  lines: { title: string; slug: string | null; price: Money }[];
  shipping: Money;
  total: Money;
  shippingAddress: Order["shippingAddress"];
  /** The Shipments sent so far, oldest first. */
  shipments: {
    id: string;
    pieces: string[];
    carrier: string;
    trackingNumber: string;
    trackingUrl: string | null;
    sentAt: string;
    deliveredAt: string | null;
  }[];
  /** How many of the Order's Pieces are not in a sent Shipment yet. */
  piecesToSend: number;
}

export async function orderView(
  payload: BasePayload,
  order: Order,
  now = new Date()
): Promise<OrderView> {
  const pieceIds = order.lines.map(({ piece }) => relationId(piece)!);

  const { docs: pieces } = await payload.find({
    collection: "pieces",
    where: { id: { in: pieceIds } },
    depth: 0,
    pagination: false,
    select: { title: true, slug: true },
    overrideAccess: true,
  });

  const byId = new Map(pieces.map((piece) => [piece.id, piece]));

  const shipments = await sentShipments(payload, order.id);
  const sent = piecesIn(shipments);

  const money = (amount: number): Money => ({
    amount,
    currency: order.currency,
  });

  return {
    orderNumber: order.orderNumber,
    state: order.state,
    stateLabel: ORDER_STATE_LABELS[order.state],
    paidAt: order.paidAt,
    cancellationWindowClosesAt: order.cancellationWindowClosesAt,
    cancellable:
      order.state === "paid" &&
      now.getTime() < new Date(order.cancellationWindowClosesAt).getTime(),
    lines: order.lines.map(({ piece, amount }) => {
      const found = byId.get(relationId(piece)!);

      return {
        title: found?.title ?? UNKNOWN_PIECE_TITLE,
        slug: found?.slug ?? null,
        price: money(amount),
      };
    }),
    shipping: money(order.shippingAmount),
    total: money(order.total),
    shippingAddress: order.shippingAddress,
    shipments: shipments.map((shipment) => ({
      id: shipment.id,
      pieces: shipment.pieces.map(
        (piece) => byId.get(relationId(piece)!)?.title ?? UNKNOWN_PIECE_TITLE
      ),
      carrier: shipment.carrier,
      trackingNumber: shipment.trackingNumber,
      trackingUrl: trackingUrl(shipment.carrier, shipment.trackingNumber),
      sentAt: shipment.sentAt ?? "",
      deliveredAt: shipment.deliveredAt ?? null,
    })),
    piecesToSend: pieceIds.filter((id) => !sent.has(id)).length,
  };
}
