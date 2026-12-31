import { createCheckout } from "@/modules/ecommerce/checkout/checkout.server";
import { createDrops } from "@/modules/ecommerce/drops/drops.server";
import { createOrderLifecycle } from "@/modules/ecommerce/orders/order-lifecycle.server";
import type {
  PaymentEvent,
  PaymentOutcome,
} from "@/modules/ecommerce/payments/payment.port";
import { createPriceReduction } from "@/modules/ecommerce/pricing/price-reduction.server";
import { createDropReminders } from "@/modules/marketing/drop-reminders/drop-reminders.server";

import type { CommerceDeps } from "./dependencies.type";

export { HOLD_MINUTES } from "@/modules/ecommerce/checkout/checkout.server";

export type {
  Cart,
  Customer,
  StartCheckoutResult,
} from "@/modules/ecommerce/checkout/checkout.server";

export { CANCELLATION_WINDOW_MINUTES } from "@/modules/ecommerce/orders/order-intake.server";

export type { CancelledBy } from "@/modules/ecommerce/orders/order-lifecycle.server";

export { WITHDRAWAL_DAYS } from "@/modules/ecommerce/orders/withdrawal-period";

export type {
  PieceOutcome,
  WithdrawalInput,
} from "@/modules/ecommerce/orders/withdrawals.server";

export type { CountryCode } from "@/modules/ecommerce/shipping/countries";

export type { CommerceDeps } from "./dependencies.type";

export type { PaymentOutcome } from "@/modules/ecommerce/payments/payment.port";

export type Commerce = ReturnType<typeof createCommerce>;

export { normalizeEmail } from "@/lib/email";

/**
 * The single way into buying. The storefront, the admin's actions, the Stripe webhook and the
 * scheduled work share this interface. Checkout owns Holds and their expiry.
 */
export function createCommerce(deps: CommerceDeps) {
  const { payments, clock } = deps;
  const { queueReminders, subscribeToDrop } = createDropReminders(deps);

  const { releaseDrop, releaseDueDrops } = createDrops({
    ...deps,
    queueReminders,
  });

  const {
    startCheckout,
    abandonCheckout,
    confirmCheckout,
    expireCheckout,
    sweepCheckouts,
  } = createCheckout(deps);

  const {
    announceWithdrawals,
    confirmDueOrders,
    resumeCancellations,
    ...orders
  } = createOrderLifecycle(deps);

  async function recordPayment(event: PaymentEvent): Promise<PaymentOutcome> {
    return event.type === "ignored"
      ? "ignored"
      : await deps.settlePayment(event);
  }

  /**
   * The time-based moves: releases Drops whose time has come, confirms Orders whose
   * Cancellation Window has closed, expires Checkouts whose Hold alarm hasn't fired, and finishes
   * Checkout releases, cancellations and emails about Withdrawals that stopped part-way.
   */
  async function runScheduledWork(): Promise<{
    dropsReleased: number;
    ordersConfirmed: number;
    checkoutsExpired: number;
    checkoutReleasesResumed: number;
    cancellationsResumed: number;
    withdrawalsAnnounced: number;
  }> {
    const now = clock.now();

    const [
      dropsReleased,
      ordersConfirmed,
      { expired: checkoutsExpired, releasesResumed: checkoutReleasesResumed },
      cancellationsResumed,
      withdrawalsAnnounced,
    ] = await Promise.all([
      releaseDueDrops(now),
      confirmDueOrders(now),
      sweepCheckouts(now),
      resumeCancellations(now),
      announceWithdrawals(now),
    ]);

    return {
      dropsReleased,
      ordersConfirmed,
      checkoutsExpired,
      checkoutReleasesResumed,
      cancellationsResumed,
      withdrawalsAnnounced,
    };
  }

  return {
    startCheckout,
    abandonCheckout,
    confirmCheckout,
    expireCheckout,
    recordPayment,
    ...orders,
    releaseDrop,
    reducePrice: createPriceReduction(deps),
    subscribeToDrop,
    parsePaymentWebhook: payments.parseWebhook,
    runScheduledWork,
  };
}
