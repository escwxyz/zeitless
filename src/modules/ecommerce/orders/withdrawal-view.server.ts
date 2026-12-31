import type { BasePayload } from "payload";

import { relationId } from "@/lib/relations";
import type { Withdrawal } from "@/payload-types";

import { withdrawalPeriodEnds, withdrawalProblem } from "./withdrawal-period";
import type { WithdrawableOrder } from "./withdrawal-period";

/** What a Customer can withdraw from, and what they already have. */
export interface WithdrawalView {
  /** Why they can't withdraw now, or `null` if they can. */
  problem: string | null;
  /** The Pieces they haven't withdrawn from yet. */
  pieces: { id: string; title: string }[];
  /** The day the period ends, or `null` until every Shipment has arrived. */
  endsAt: string | null;
  /** Their Withdrawals so far, oldest first. */
  made: {
    id: string;
    pieces: string[];
    notifiedAt: string;
    refunded: boolean;
  }[];
}

/** An Order's Withdrawals, oldest first. */
export async function withdrawalsOf(
  payload: BasePayload,
  orderId: string
): Promise<Withdrawal[]> {
  const { docs } = await payload.find({
    collection: "withdrawals",
    where: { order: { equals: orderId } },
    sort: "notifiedAt",
    depth: 0,
    pagination: false,
    overrideAccess: true,
  });

  return docs;
}

export const returnedPieces = ({
  pieces,
}: Pick<Withdrawal, "pieces">): string[] =>
  pieces.map(({ piece }) => relationId(piece)!);

export function withdrawalView({
  deliveredAt,
  now,
  order,
  pieces,
  withdrawals,
}: {
  order: WithdrawableOrder;
  /** The Order's Pieces. */
  pieces: readonly { id: string; title: string }[];
  withdrawals: readonly Withdrawal[];
  deliveredAt: string | null;
  now: Date;
}): WithdrawalView {
  const titles = new Map(pieces.map(({ id, title }) => [id, title]));
  const withdrawn = new Set(withdrawals.flatMap(returnedPieces));

  return {
    problem: withdrawalProblem(order, deliveredAt, now),
    pieces: pieces.filter(({ id }) => !withdrawn.has(id)),
    endsAt:
      order.state === "delivered" && deliveredAt !== null
        ? withdrawalPeriodEnds(deliveredAt).toISOString()
        : null,
    made: withdrawals.map((withdrawal) => ({
      id: withdrawal.id,
      pieces: returnedPieces(withdrawal).flatMap((id) => titles.get(id) ?? []),
      notifiedAt: withdrawal.notifiedAt,
      refunded: (withdrawal.refundedAt ?? "") !== "",
    })),
  };
}
