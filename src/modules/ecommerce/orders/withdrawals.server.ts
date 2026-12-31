import type { BasePayload } from "payload";

import type { Clock } from "@/lib/clock";
import { relationId } from "@/lib/relations";
import { findPieces } from "@/modules/ecommerce/catalogue/pieces.server";
import { CommerceError } from "@/modules/ecommerce/commerce/commerce-error";
import { asCommerce } from "@/modules/ecommerce/commerce/commerce.access";
import type { StateMoves } from "@/modules/ecommerce/commerce/state-moves.d1";
import type { PaymentPort } from "@/modules/ecommerce/payments/payment.port";
import { money } from "@/modules/system/notifications/email-message";
import type { Notifications } from "@/modules/system/notifications/email.queue";
import type { Withdrawal } from "@/payload-types";

import { findOrder } from "./orders.server";
import { lastDeliveredAt } from "./shipments.server";
import { isPastWithdrawal, WITHDRAWAL_DAYS } from "./withdrawal-period";
import { returnedPieces, withdrawalsOf } from "./withdrawal-view.server";

export type PieceOutcome = "available" | "retired";

export interface WithdrawalInput {
  pieces: readonly { piece: string; outcome: PieceOutcome }[];
  /** When the Customer said they are withdrawing. Defaults to now. */
  notifiedAt?: Date;
  receivedAt?: Date;
  /** For loss in value, in cents of the Order's currency. */
  deduction?: number;
  /** What to refund, in cents of the Order's currency. Defaults to the returned Pieces' amounts, plus
   * the Shipping Rate once every Piece has come back, less the deduction. */
  refundAmount?: number;
  note?: string;
}

export interface WithdrawalDeps {
  payload: BasePayload;
  payments: Pick<PaymentPort, "refund">;
  moves: Pick<StateMoves, "returnSoldPieces">;
  notifications: Notifications;
  clock: Clock;
}

export function createWithdrawals({
  payload,
  payments,
  moves,
  notifications,
  clock,
}: WithdrawalDeps) {
  /**
   * Refunds a recorded Withdrawal once and puts each returned Piece back on sale or Retires it.
   * Staff can also record one in the admin, which settles it the same way.
   */
  async function settleWithdrawal(withdrawalId: string): Promise<Withdrawal> {
    const withdrawal = await payload.findByID({
      collection: "withdrawals",
      id: withdrawalId,
      depth: 0,
      ...asCommerce,
    });

    if ((withdrawal.refundedAt ?? "") !== "") {
      return withdrawal;
    }

    const order = await findOrder(payload, relationId(withdrawal.order)!);

    const returned = withdrawal.pieces.map(({ piece, outcome }) => ({
      piece: relationId(piece)!,
      outcome: outcome ?? "available",
    }));

    const returnedIds = new Set(returned.map(({ piece }) => piece));
    const deduction = withdrawal.deduction ?? 0;

    // Counts what earlier Withdrawals already brought back, so the last one refunds the shipping
    const others = await withdrawalsOf(payload, order.id);

    const back = new Set([
      ...returnedIds,
      ...others
        .filter(({ refundedAt }) => (refundedAt ?? "") !== "")
        .flatMap(returnedPieces),
    ]);

    const everything = order.lines.every(({ piece }) =>
      back.has(relationId(piece)!)
    );

    const refundAmount =
      withdrawal.refundAmount ??
      Math.max(
        0,
        order.lines
          .filter(({ piece }) => returnedIds.has(relationId(piece)!))
          .reduce((sum, { amount }) => sum + amount, 0) +
          (everything ? order.shippingAmount : 0) -
          deduction
      );

    const paymentIntentId = order.stripe?.paymentIntentId ?? "";

    if (refundAmount > 0 && paymentIntentId !== "") {
      await payments.refund({
        paymentIntentId,
        amount: refundAmount,
        idempotencyKey: `withdrawal-${withdrawal.id}`,
      });
    }

    await Promise.all(
      (["available", "retired"] as const).map(
        async (outcome) =>
          await moves.returnSoldPieces(
            order.id,
            returned
              .filter((line) => line.outcome === outcome)
              .map(({ piece }) => piece),
            outcome
          )
      )
    );

    const settled = await payload.update({
      collection: "withdrawals",
      id: withdrawal.id,
      data: { refundAmount, refundedAt: clock.now().toISOString() },
      depth: 0,
      ...asCommerce,
    });

    const pieces = await findPieces(payload, [...returnedIds]);

    await notifications.send({
      kind: "withdrawal-recorded",
      to: order.email,
      orderNumber: order.orderNumber,
      pieces: pieces.map(({ title }) => title),
      refund: money(refundAmount, order.currency),
      deduction: money(deduction, order.currency),
    });

    return settled;
  }

  /** Records a Customer's Withdrawal whose Pieces are back, and settles it. */
  async function recordWithdrawal(
    orderId: string,
    input: WithdrawalInput
  ): Promise<Withdrawal> {
    // Refuses an Order that doesn't exist
    const order = await findOrder(payload, orderId);
    const notifiedAt = input.notifiedAt ?? clock.now();
    const deliveredAt = await lastDeliveredAt(payload, orderId);

    if (
      order.state === "delivered" &&
      deliveredAt !== null &&
      isPastWithdrawal(deliveredAt, notifiedAt)
    ) {
      throw new CommerceError(
        "withdrawal-late",
        `A Withdrawal must be made within ${WITHDRAWAL_DAYS} days of delivery.`
      );
    }

    const withdrawal = await payload.create({
      collection: "withdrawals",
      data: {
        order: orderId,
        notifiedAt: notifiedAt.toISOString(),
        receivedAt: (input.receivedAt ?? clock.now()).toISOString(),
        pieces: input.pieces.map(({ piece, outcome }) => ({ piece, outcome })),
        deduction: input.deduction,
        refundAmount: input.refundAmount,
        note: input.note,
      },
      depth: 0,
      ...asCommerce,
    });

    return await settleWithdrawal(withdrawal.id);
  }

  return { recordWithdrawal, settleWithdrawal };
}
