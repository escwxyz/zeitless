import type { BasePayload } from "payload";

import { MINUTE_MS } from "@/lib/clock";
import type { Clock } from "@/lib/clock";
import { relationId } from "@/lib/relations";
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

// A cancellation left unfinished this long ago is finished by the scheduled work. Until then
// the request that started it may still be at work.
const RESUME_AFTER_MS = 2 * MINUTE_MS;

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

const isSet = (value: string | null | undefined): value is string =>
  value !== null && value !== undefined && value !== "";

const notCancellable = () =>
  new CommerceError(
    "not-cancellable",
    "This Order can no longer be cancelled."
  );

export function createOrderCancellation({
  payload,
  payments,
  moves,
  notifications,
  clock,
}: OrderCancellationDeps) {
  async function record(
    orderId: string,
    cancellation: NonNullable<Order["cancellation"]>
  ): Promise<Order> {
    return await payload.update({
      collection: "orders",
      id: orderId,
      data: { cancellation },
      depth: 0,
      ...asCommerce,
    });
  }

  /** Pieces of this Order that a later, uncancelled Order has bought. */
  async function boughtSince(order: Order, pieceIds: readonly string[]) {
    if (pieceIds.length === 0) {
      return new Set<string>();
    }

    const { docs } = await payload.find({
      collection: "orders",
      where: {
        and: [
          {
            or: [
              { paidAt: { greater_than: order.paidAt } },
              {
                and: [
                  { paidAt: { equals: order.paidAt } },
                  { createdAt: { greater_than: order.createdAt } },
                ],
              },
            ],
          },
          { state: { not_equals: "cancelled" } },
          { "lines.piece": { in: [...pieceIds] } },
        ],
      },
      depth: 0,
      pagination: false,
      select: { lines: true },
      ...asCommerce,
    });

    return new Set(docs.flatMap(({ lines }) => linePieces(lines)));
  }

  /**
   * The steps after the move to Cancelled, each recorded once done, so running it again after a
   * failure picks up where it stopped. The refund is idempotent at Stripe; the email may go out
   * twice if a run stops between queueing it and recording that it finished.
   */
  async function finish(order: Order): Promise<Order> {
    let current = order;
    const cancellation = { ...current.cancellation };

    if (!isSet(cancellation.refundedAt)) {
      const paymentIntentId = current.stripe?.paymentIntentId ?? "";

      if (paymentIntentId !== "") {
        await payments.refund({
          paymentIntentId,
          idempotencyKey: `cancel-${current.id}`,
        });
      }

      cancellation.refundedAt = clock.now().toISOString();
      current = await record(current.id, cancellation);
    }

    const retired = new Set(
      (cancellation.retiredPieces ?? []).map((piece) => relationId(piece)!)
    );

    // A Piece put back on sale by an earlier run may have been bought again since
    const pieceIds = linePieces(current.lines);
    const taken = await boughtSince(current, pieceIds);
    const ours = pieceIds.filter((id) => !taken.has(id));

    await moves.eachPiece(
      ours.filter((id) => retired.has(id)),
      "sold",
      "retired"
    );
    await moves.eachPiece(
      ours.filter((id) => !retired.has(id)),
      "sold",
      "available"
    );

    await notifications.send({
      kind: "order-cancelled",
      to: current.email,
      order: await orderSummary(payload, current),
      refund: money(current.total, current.currency),
    });

    return await record(current.id, {
      ...cancellation,
      completedAt: clock.now().toISOString(),
    });
  }

  /**
   * Cancels an Order with a full refund. A Customer may do so only inside the Cancellation
   * Window; Staff until the Order ships. Cancelling an Order whose cancellation stopped part-way
   * finishes it, whoever asks and however late.
   */
  async function cancelOrder(
    orderId: string,
    cancelledBy: CancelledBy
  ): Promise<Order> {
    const order = await findOrder(payload, orderId);

    if (order.state === "cancelled") {
      if (isSet(order.cancellation?.completedAt)) {
        throw notCancellable();
      }

      return await finish(order);
    }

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
      throw notCancellable();
    }

    const outcomes =
      cancelledBy.by === "staff" ? (cancelledBy.outcomes ?? {}) : {};

    // Recorded before anything that can fail, so a retry finishes it the same way
    const cancelled = await record(orderId, {
      cancelledAt: now.toISOString(),
      cancelledBy: cancelledBy.by,
      reason: cancelledBy.by === "staff" ? cancelledBy.reason : undefined,
      retiredPieces: linePieces(order.lines).filter(
        (id) => outcomes[id] === "retired"
      ),
    });

    return await finish(cancelled);
  }

  /** Finishes cancellations that stopped part-way. Returns how many it finished. */
  async function resumeCancellations(now: Date): Promise<number> {
    const before = new Date(now.getTime() - RESUME_AFTER_MS).toISOString();

    const { docs } = await payload.find({
      collection: "orders",
      where: {
        and: [
          { state: { equals: "cancelled" } },
          { "cancellation.completedAt": { exists: false } },
          {
            or: [
              { "cancellation.cancelledAt": { less_than: before } },
              // Stopped between the move to Cancelled and recording who cancelled it
              {
                and: [
                  { "cancellation.cancelledAt": { exists: false } },
                  { updatedAt: { less_than: before } },
                ],
              },
            ],
          },
        ],
      },
      depth: 0,
      pagination: false,
      ...asCommerce,
    });

    // One failing refund mustn't hold up the others; it is retried on the next run
    const results = await Promise.allSettled(
      docs.map(async (order) => await finish(order))
    );

    for (const [index, result] of results.entries()) {
      if (result.status === "rejected") {
        console.error(
          "Could not finish cancelling Order",
          docs[index]?.id,
          result.reason instanceof Error ? result.reason.name : "unknown"
        );
      }
    }

    return results.filter(({ status }) => status === "fulfilled").length;
  }

  return { cancelOrder, resumeCancellations };
}
