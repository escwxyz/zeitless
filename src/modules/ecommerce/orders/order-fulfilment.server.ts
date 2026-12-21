import type { BasePayload } from "payload";

import type { Clock } from "@/lib/clock";
import { CommerceError } from "@/modules/ecommerce/commerce/commerce-error";
import { asCommerce } from "@/modules/ecommerce/commerce/commerce.access";
import type { StateMoves } from "@/modules/ecommerce/commerce/state-moves.d1";
import { trackingUrl } from "@/modules/system/notifications/email-message";
import type { Notifications } from "@/modules/system/notifications/email.queue";
import type { Order } from "@/payload-types";

import { findOrder } from "./orders.server";

export interface OrderFulfilmentDeps {
  payload: BasePayload;
  moves: Pick<StateMoves, "order">;
  notifications: Notifications;
  clock: Clock;
}

/** Confirmation once the Cancellation Window closes, then Shipment and delivery. */
export function createOrderFulfilment({
  payload,
  moves,
  notifications,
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

  /** Staff sent the Shipment. Entering a corrected tracking number sends the email again. */
  async function shipOrder(
    orderId: string,
    carrier: string,
    trackingNumber: string
  ): Promise<Order> {
    const order = await findOrder(payload, orderId);

    if (carrier.trim() === "" || trackingNumber.trim() === "") {
      throw new CommerceError(
        "tracking-missing",
        "Enter a carrier and a tracking number."
      );
    }

    if (
      order.state !== "shipped" &&
      !(await moves.order(orderId, ["confirmed"], "shipped"))
    ) {
      throw new CommerceError(
        "not-shippable",
        "Only a Confirmed Order can ship. Its Cancellation Window may still be open."
      );
    }

    const shipped = await payload.update({
      collection: "orders",
      id: orderId,
      data: {
        shipment: {
          carrier: carrier.trim(),
          trackingNumber: trackingNumber.trim(),
          shippedAt: order.shipment?.shippedAt ?? clock.now().toISOString(),
        },
      },
      depth: 0,
      ...asCommerce,
    });

    await notifications.send({
      kind: "order-shipped",
      to: order.email,
      orderNumber: order.orderNumber,
      carrier: carrier.trim(),
      trackingNumber: trackingNumber.trim(),
      trackingUrl: trackingUrl(carrier, trackingNumber.trim()),
    });

    return shipped;
  }

  /** The Shipment reached the Customer, which starts the 14-day Withdrawal period. */
  async function markDelivered(orderId: string): Promise<Order> {
    const order = await findOrder(payload, orderId);

    if (!(await moves.order(orderId, ["shipped"], "delivered"))) {
      throw new CommerceError(
        "not-shipped",
        "Only a Shipped Order can be delivered."
      );
    }

    return await payload.update({
      collection: "orders",
      id: orderId,
      data: {
        shipment: { ...order.shipment, deliveredAt: clock.now().toISOString() },
      },
      depth: 0,
      ...asCommerce,
    });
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

  return { confirmOrder, confirmDueOrders, shipOrder, markDelivered };
}
