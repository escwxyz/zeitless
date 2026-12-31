import { DAY_MS, MINUTE_MS } from "@/lib/clock";
import type { Order } from "@/payload-types";

/** How long after delivery a Customer may withdraw. */
export const WITHDRAWAL_DAYS = 14;

/**
 * The day of delivery doesn't count, and a period that ends on a weekend or public holiday runs
 * until the end of the next working day (§§ 187, 188, 193 BGB). The longest run of those, Good
 * Friday to Easter Monday, adds less than five days.
 */
const EXTRA_DAYS = 5;

/** The day the Withdrawal period ends, unless that is a weekend or public holiday. */
export const withdrawalPeriodEnds = (deliveredAt: string): Date =>
  new Date(Date.parse(deliveredAt) + WITHDRAWAL_DAYS * DAY_MS);

/** Whether it is too late to withdraw from an Order whose last Shipment arrived then. */
export const isPastWithdrawal = (deliveredAt: string, at: Date): boolean =>
  at.getTime() >
  withdrawalPeriodEnds(deliveredAt).getTime() + EXTRA_DAYS * DAY_MS;

export type WithdrawableOrder = Pick<
  Order,
  "state" | "cancellationWindowClosesAt"
>;

/**
 * Why a Customer can't withdraw from an Order at this moment, or `null` if they can. They can
 * before it arrives too. `deliveredAt` is when its last Shipment arrived, once all of them have.
 */
export function withdrawalProblem(
  { cancellationWindowClosesAt, state }: WithdrawableOrder,
  deliveredAt: string | null,
  now: Date
): string | null {
  if (state === "cancelled") {
    return "This Order is cancelled and refunded in full, so there is nothing to withdraw from.";
  }

  const windowLeft = Date.parse(cancellationWindowClosesAt) - now.getTime();

  if (state === "paid" && windowLeft > 0) {
    const minutes = Math.ceil(windowLeft / MINUTE_MS);

    return `You can still cancel this Order for a full refund, with the private link in its confirmation email. In ${minutes} ${minutes === 1 ? "minute" : "minutes"} you can withdraw from it here instead.`;
  }

  if (
    state === "delivered" &&
    deliveredAt !== null &&
    isPastWithdrawal(deliveredAt, now)
  ) {
    return `The ${WITHDRAWAL_DAYS} days to withdraw from this Order are over.`;
  }

  return null;
}
