import type { BasePayload } from "payload";

import type { Clock } from "@/lib/clock";
import { linePieces } from "@/modules/ecommerce/catalogue/pieces.server";
import { CommerceError } from "@/modules/ecommerce/commerce/commerce-error";
import { asCommerce } from "@/modules/ecommerce/commerce/commerce.access";
import type { StateMoves } from "@/modules/ecommerce/commerce/state-moves.d1";
import type { PaymentPort } from "@/modules/ecommerce/payments/payment.port";
import { money } from "@/modules/system/notifications/email-message";
import type { Notifications } from "@/modules/system/notifications/email.queue";
import type { Order } from "@/payload-types";

import { orderSummary } from "./order-summary.server";
import { findOrder } from "./orders.server";
import type { PieceOutcome } from "./withdrawals.server";

export type CancelledBy =
  | { by: "customer" }
  | {
      by: "staff";
      reason?: string;
      /** Where each Piece goes. A Piece left out goes back to Available. */
      outcomes?: Readonly<Record<string, PieceOutcome>>;
    };

export interface OrderCancellationDeps {
  payload: BasePayload;
  payments: Pick<PaymentPort, "refund">;
  moves: Pick<StateMoves, "order" | "eachPiece">;
  notifications: Notifications;
  clock: Clock;
}

export function createOrderCancellation({
  payload,
  payments,
  moves,
  notifications,
  clock,
}: OrderCancellationDeps) {
  /**
   * Cancels an Order with a full refund. A Customer may do so only inside the Cancellation
   * Window; Staff until the Order ships.
   */
  async function cancelOrder(
    orderId: string,
    cancelledBy: CancelledBy
  ): Promise<Order> {
    const order = await findOrder(payload, orderId);
    const now = clock.now();

    const from: Order["state"][] =
      cancelledBy.by === "customer" ? ["paid"] : ["paid", "confirmed"];

    if (
      cancelledBy.by === "customer" &&
      now.getTime() >= new Date(order.cancellationWindowClosesAt).getTime()
    ) {
      throw new CommerceError(
        "window-closed",
        "The Cancellation Window has closed, so this Order can no longer be cancelled."
      );
    }

    if (
      !from.includes(order.state) ||
      !(await moves.order(orderId, from, "cancelled"))
    ) {
      throw new CommerceError(
        "not-cancellable",
        "This Order can no longer be cancelled."
      );
    }

    const paymentIntentId = order.stripe?.paymentIntentId ?? "";

    if (paymentIntentId !== "") {
      await payments.refund({
        paymentIntentId,
        idempotencyKey: `cancel-${order.id}`,
      });
    }

    const pieceIds = linePieces(order.lines);

    const outcomes =
      cancelledBy.by === "staff" ? (cancelledBy.outcomes ?? {}) : {};

    const retired = pieceIds.filter((id) => outcomes[id] === "retired");

    await moves.eachPiece(retired, "sold", "retired");
    await moves.eachPiece(
      pieceIds.filter((id) => !retired.includes(id)),
      "sold",
      "available"
    );

    const cancelled = await payload.update({
      collection: "orders",
      id: orderId,
      data: {
        cancellation: {
          cancelledAt: now.toISOString(),
          cancelledBy: cancelledBy.by,
          reason: cancelledBy.by === "staff" ? cancelledBy.reason : undefined,
        },
      },
      depth: 0,
      ...asCommerce,
    });

    await notifications.send({
      kind: "order-cancelled",
      to: order.email,
      order: await orderSummary(payload, cancelled),
      refund: money(order.total, order.currency),
    });

    return cancelled;
  }

  return { cancelOrder };
}
