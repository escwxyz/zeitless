import type { BasePayload } from "payload";

import type { Clock } from "@/lib/clock";
import { asCommerce } from "@/modules/ecommerce/commerce/commerce.access";
import type { StateMoves } from "@/modules/ecommerce/commerce/state-moves.d1";

import { findOrder } from "./orders.server";

export interface OrderFulfilmentDeps {
  payload: BasePayload;
  moves: Pick<StateMoves, "order">;
  clock: Clock;
}

/** Confirmation once the Cancellation Window closes. Shipments then ship and deliver the Order. */
export function createOrderFulfilment({
  payload,
  moves,
  clock,
}: OrderFulfilmentDeps) {
  /** Locks an Order once its Cancellation Window has closed. Returns whether it moved. */
  async function confirmOrder(orderId: string): Promise<boolean> {
    const order = await findOrder(payload, orderId);

    if (
      clock.now().getTime() <
      new Date(order.cancellationWindowClosesAt).getTime()
    ) {
      return false;
    }

    return await moves.order(orderId, ["paid"], "confirmed");
  }

  async function confirmDueOrders(now: Date): Promise<number> {
    const { docs } = await payload.find({
      collection: "orders",
      where: {
        and: [
          { state: { equals: "paid" } },
          {
            cancellationWindowClosesAt: { less_than_equal: now.toISOString() },
          },
        ],
      },
      depth: 0,
      pagination: false,
      ...asCommerce,
    });

    const moved = await Promise.all(
      docs.map(async ({ id }) => await confirmOrder(id))
    );

    return moved.filter(Boolean).length;
  }

  return { confirmOrder, confirmDueOrders };
}
