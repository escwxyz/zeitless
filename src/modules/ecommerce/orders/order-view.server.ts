import type { BasePayload } from "payload";

import { relationId } from "@/lib/relations";
import type { Money } from "@/modules/ecommerce/pricing/money";
import { trackingUrl } from "@/modules/system/notifications/email-message";
import type { Order } from "@/payload-types";

import { ORDER_STATE_LABELS } from "./order-state";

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
  tracking: { carrier: string; number: string; url: string | null } | null;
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

  const money = (amount: number): Money => ({
    amount,
    currency: order.currency,
  });

  const carrier = order.shipment?.carrier ?? "";
  const trackingNumber = order.shipment?.trackingNumber ?? "";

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
        title: found?.title ?? "Piece",
        slug: found?.slug ?? null,
        price: money(amount),
      };
    }),
    shipping: money(order.shippingAmount),
    total: money(order.total),
    shippingAddress: order.shippingAddress,
    tracking:
      carrier === "" || trackingNumber === ""
        ? null
        : {
            carrier,
            number: trackingNumber,
            url: trackingUrl(carrier, trackingNumber),
          },
  };
}
