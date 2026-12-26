import type { BasePayload } from "payload";

import { MINUTE_MS } from "@/lib/clock";
import type { Clock } from "@/lib/clock";
import { relationId } from "@/lib/relations";
import { hashToken } from "@/lib/tokens";
import { asCommerce } from "@/modules/ecommerce/commerce/commerce.access";
import type { StateMoves } from "@/modules/ecommerce/commerce/state-moves.d1";
import type {
  PaymentOutcome,
  PaymentPort,
  SettlementEvent,
} from "@/modules/ecommerce/payments/payment.port";
import type { Checkout } from "@/payload-types";

import { findCheckout } from "./checkouts.server";
import type { Holds } from "./holds.port";

// A Hold whose alarm should have fired this long ago is swept by the scheduled work
const SWEEP_AFTER_MS = 2 * MINUTE_MS;

/** Ends a Checkout's Hold on each of these Pieces. */
export async function releaseHolds(
  holds: Pick<Holds, "release">,
  pieceIds: readonly string[],
  checkoutId: string
) {
  await Promise.all(
    pieceIds.map(async (pieceId) => {
      await holds.release(pieceId, checkoutId);
    })
  );
}

export interface CheckoutEndingDeps {
  payload: BasePayload;
  releaseCheckout: (id: string) => Promise<boolean>;
  payments: Pick<PaymentPort, "expireSession" | "findPayment">;
  settlePayment: (event: SettlementEvent) => Promise<PaymentOutcome>;
  moves: Pick<StateMoves, "checkout">;
  clock: Clock;
}

const ENDED_WITHOUT_PAYMENT: readonly Checkout["state"][] = [
  "abandoned",
  "expired",
];

export const isReleased = ({ releasedAt }: Checkout) =>
  releasedAt !== null && releasedAt !== undefined && releasedAt !== "";

async function sweep(
  checkouts: Checkout[],
  attempt: (id: string) => Promise<boolean>,
  action: "expire" | "release"
) {
  const results = await Promise.all(
    checkouts.map(async ({ id }) => {
      try {
        return await attempt(id);
      } catch {
        console.error("Could not", action, "Checkout", id);

        return false;
      }
    })
  );

  return results.filter(Boolean).length;
}

/** How a Checkout ends: abandoned, expired, failed or completed. Each one releases its Holds. */
export function createCheckoutEnding({
  payload,
  releaseCheckout,
  payments,
  settlePayment,
  moves,
  clock,
}: CheckoutEndingDeps) {
  /** Settles a session Stripe says is paid, without waiting for its webhook. */
  async function settleSession(sessionId: string) {
    const payment = await payments.findPayment(sessionId);

    if (payment !== null) {
      await settlePayment(payment);
    }
  }

  /**
   * The Customer came back from paying. Creates the Order now if the webhook hasn't yet, so
   * a late or missing webhook costs them nothing. `null` for a session the shop doesn't know.
   */
  async function confirmCheckout(sessionId: string): Promise<Checkout | null> {
    const {
      docs: [checkout],
    } = await payload.find({
      collection: "checkouts",
      where: { stripeSessionId: { equals: sessionId } },
      depth: 0,
      limit: 1,
      ...asCommerce,
    });

    if (checkout === undefined) {
      return null;
    }

    const awaitsOrder =
      (checkout.state === "active" || checkout.state === "completed") &&
      relationId(checkout.order) === undefined &&
      checkout.releaseBlocked !== true;

    if (!awaitsOrder) {
      return checkout;
    }

    try {
      await settleSession(sessionId);
    } catch (error) {
      // The settlement's own alarm, the webhook or the Hold's expiry finishes it
      console.error(
        "Could not confirm Checkout",
        checkout.id,
        error instanceof Error ? error.name : "unknown"
      );
    }

    return await findCheckout(payload, checkout.id);
  }

  /** Ends an active Checkout, or finishes the release of one that already ended. */
  async function endAndRelease(
    checkout: Checkout,
    to: "abandoned" | "expired"
  ) {
    if (checkout.state === "active") {
      // Whoever won a race to end or complete it releases it, or the sweep does
      if (!(await moves.checkout(checkout.id, ["active"], to))) {
        return false;
      }
    } else if (
      !ENDED_WITHOUT_PAYMENT.includes(checkout.state) ||
      isReleased(checkout)
    ) {
      return false;
    }

    // Ownership disputes prevent release, but Stripe must still close at the deadline.
    if (checkout.releaseBlocked === true) {
      return false;
    }

    return await releaseCheckout(checkout.id);
  }

  // A verified failure is terminal even for a completed, unpaid Stripe session.
  async function failCheckout(id: string, sessionId: string) {
    const checkout = await findCheckout(payload, id);

    if (checkout?.stripeSessionId !== sessionId) {
      return false;
    }

    return await endAndRelease(checkout, "expired");
  }

  async function endCheckout(id: string, to: "abandoned" | "expired") {
    const checkout = await findCheckout(payload, id);

    if (checkout === null) {
      return false;
    }

    // Ended before, but its release was interrupted: Stripe has already been asked
    if (checkout.state !== "active") {
      return await endAndRelease(checkout, to);
    }

    const sessionId = checkout.stripeSessionId;

    // Leave the Checkout active for the webhook or scheduled sweep on uncertainty.
    if (sessionId !== null && sessionId !== undefined) {
      let status;

      try {
        status = await payments.expireSession(sessionId);
      } catch (error) {
        if (to === "expired") {
          throw error;
        }

        // Bring the scheduled retry forward without making any Piece Available.
        const now = clock.now();

        if (new Date(checkout.holdExpiresAt) > now) {
          await payload.update({
            collection: "checkouts",
            id,
            data: { holdExpiresAt: now.toISOString() },
            ...asCommerce,
          });
        }

        return false;
      }

      // At the deadline a paid session's webhook is overdue, so ask Stripe for the payment. A
      // disputed Checkout waits for Staff.
      if (
        status === "paid" &&
        to === "expired" &&
        checkout.releaseBlocked !== true
      ) {
        await settleSession(sessionId);
      }

      if (status !== "expired") {
        return false;
      }
    }

    return await endAndRelease(checkout, to);
  }

  /**
   * The Customer left the payment page. With a token, it must be the one from the Checkout's own
   * link. Returns true only when the Hold was released.
   */
  async function abandonCheckout(
    checkoutId: string,
    options: { token?: string } = {}
  ): Promise<boolean> {
    if (options.token !== undefined) {
      const checkout = await findCheckout(payload, checkoutId);

      if (checkout?.abandonTokenHash !== (await hashToken(options.token))) {
        return false;
      }
    }

    return await endCheckout(checkoutId, "abandoned");
  }

  /** The Hold ran out. Returns true only when the Hold was released. */
  async function expireCheckout(checkoutId: string): Promise<boolean> {
    return await endCheckout(checkoutId, "expired");
  }

  /** Finishes releasing Checkouts that ended or completed without it. */
  async function resumeReleases(before: string) {
    const { docs } = await payload.find({
      collection: "checkouts",
      where: {
        and: [
          { releaseBlocked: { equals: false } },
          { state: { in: [...ENDED_WITHOUT_PAYMENT, "completed"] } },
          { releasedAt: { exists: false } },
          // Not while the request that ended it may still be releasing it
          { updatedAt: { less_than: before } },
        ],
      },
      depth: 0,
      pagination: false,
      ...asCommerce,
    });

    return await sweep(docs, releaseCheckout, "release");
  }

  async function expireOverdue(before: string) {
    const checkouts = await payload.find({
      collection: "checkouts",
      where: {
        and: [
          { state: { equals: "active" } },
          { holdExpiresAt: { less_than: before } },
        ],
      },
      depth: 0,
      pagination: false,
      ...asCommerce,
    });

    return await sweep(checkouts.docs, expireCheckout, "expire");
  }

  async function sweepCheckouts(now: Date) {
    const before = new Date(now.getTime() - SWEEP_AFTER_MS).toISOString();

    const [expired, releasesResumed] = await Promise.all([
      expireOverdue(before),
      resumeReleases(before),
    ]);

    return { expired, releasesResumed };
  }

  async function complete(checkout: Checkout) {
    // Settlement can resume after the state move but before releasing the Holds.
    if (
      checkout.state !== "completed" &&
      !(await moves.checkout(checkout.id, ["active"], "completed"))
    ) {
      return false;
    }

    if (!isReleased(checkout)) {
      await releaseCheckout(checkout.id);
    }

    return true;
  }

  return {
    abandonCheckout,
    confirmCheckout,
    expireCheckout,
    failCheckout,
    sweepCheckouts,
    complete,
  };
}
