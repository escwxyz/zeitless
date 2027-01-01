import type { BasePayload } from "payload";

import { relationId } from "@/lib/relations";
import type { Money } from "@/modules/ecommerce/pricing/money";
import type { Address } from "@/modules/ecommerce/shipping/address.schema";
import { storedAddress } from "@/modules/ecommerce/shipping/stored-address";
import { trackingUrl } from "@/modules/system/notifications/email-message";
import type { Order, OrdersSelect } from "@/payload-types";

import { ORDER_STATE_LABELS } from "./order-state";
import {
  lastArrival,
  piecesIn,
  sentShipments,
  UNKNOWN_PIECE_TITLE,
} from "./shipments.server";
import { withdrawalsOf, withdrawalView } from "./withdrawal-view.server";
import type { WithdrawalView } from "./withdrawal-view.server";

/** What a Customer's view of an Order is made from: no Stripe IDs, no Staff notes. */
export const ORDER_FIELDS = {
  orderNumber: true,
  email: true,
  state: true,
  paidAt: true,
  cancellationWindowClosesAt: true,
  currency: true,
  lines: true,
  shippingAmount: true,
  total: true,
  shippingAddress: true,
  invoiceAddress: true,
} as const satisfies OrdersSelect;

export type CustomerOrder = Pick<Order, "id" | keyof typeof ORDER_FIELDS>;

/** An Order as its Customer sees it: no Stripe IDs, no Costs. */
export interface OrderView {
  orderNumber: string;
  /** Where the shop writes to about this Order. */
  email: string;
  state: Order["state"];
  stateLabel: string;
  paidAt: string;
  cancellationWindowClosesAt: string;
  cancellable: boolean;
  lines: { title: string; slug: string | null; price: Money }[];
  shipping: Money;
  total: Money;
  shippingAddress: Order["shippingAddress"];
  /** `null` when it is the Shipping Address. */
  invoiceAddress: Address | null;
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
  withdrawal: WithdrawalView;
}

/**
 * The caller has already established that this Customer may see the Order, by its private link or
 * by their Account. The reads below override access because a Guest has no user to check, and
 * because a bought Piece is named even after Staff took it back to Draft.
 */
export async function orderView(
  payload: BasePayload,
  order: CustomerOrder,
  now = new Date()
): Promise<OrderView> {
  const pieceIds = order.lines.map(({ piece }) => relationId(piece)!);

  const { docs: pieces } = await payload.find({
    collection: "pieces",
    where: { id: { in: pieceIds } },
    depth: 0,
    pagination: false,
    select: { title: true, slug: true, state: true },
    overrideAccess: true,
  });

  const byId = new Map(pieces.map((piece) => [piece.id, piece]));

  const [shipments, withdrawals] = await Promise.all([
    sentShipments(payload, order.id),
    withdrawalsOf(payload, order.id),
  ]);

  const sent = piecesIn(shipments);

  const money = (amount: number): Money => ({
    amount,
    currency: order.currency,
  });

  return {
    orderNumber: order.orderNumber,
    email: order.email,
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
        // A Draft has no page for the Customer to open
        slug:
          found === undefined || found.state === "draft" ? null : found.slug,
        price: money(amount),
      };
    }),
    shipping: money(order.shippingAmount),
    total: money(order.total),
    shippingAddress: order.shippingAddress,
    invoiceAddress: storedAddress(order.invoiceAddress),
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
    withdrawal: withdrawalView({
      order,
      pieces: pieceIds.map((id) => ({
        id,
        title: byId.get(id)?.title ?? UNKNOWN_PIECE_TITLE,
      })),
      withdrawals,
      deliveredAt: lastArrival(shipments),
      now,
    }),
  };
}
