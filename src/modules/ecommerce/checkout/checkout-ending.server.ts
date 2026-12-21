import type { BasePayload } from "payload";

import { MINUTE_MS } from "@/lib/clock";
import type { Clock } from "@/lib/clock";
import { hashToken } from "@/lib/tokens";
import { linePieces } from "@/modules/ecommerce/catalogue/pieces.server";
import { asCommerce } from "@/modules/ecommerce/commerce/commerce.access";
import type { StateMoves } from "@/modules/ecommerce/commerce/state-moves.d1";
import type { PaymentPort } from "@/modules/ecommerce/payments/payment.port";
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
  holds: Pick<Holds, "release">;
  payments: Pick<PaymentPort, "expireSession">;
  moves: Pick<StateMoves, "checkout" | "releaseCheckout">;
  clock: Clock;
}

const ENDED: readonly Checkout["state"][] = ["abandoned", "expired"];

const isReleased = ({ releasedAt }: Checkout) =>
  releasedAt !== null && releasedAt !== undefined && releasedAt !== "";

/** How a Checkout ends: abandoned, expired, failed or completed. Each one releases its Holds. */
export function createCheckoutEnding({
  payload,
  holds,
  payments,
  moves,
  clock,
}: CheckoutEndingDeps) {
  /**
   * Releases an ended Checkout's Holds and moves its Pieces on. Safe to repeat after a failure:
   * releasing a Hold only ends this Checkout's own, and the Pieces move in the same transaction
   * that records the release, so they move once. Returns whether this call released it.
   */
  async function release(checkout: Checkout, to: "available" | "sold") {
    const pieceIds = linePieces(checkout.lines);
    await releaseHolds(holds, pieceIds, checkout.id);

    return await moves.releaseCheckout(checkout.id, pieceIds, to);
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
    } else if (!ENDED.includes(checkout.state) || isReleased(checkout)) {
      return false;
    }

    return await release(checkout, "available");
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
          { state: { in: [...ENDED, "completed"] } },
          { releasedAt: { exists: false } },
          // Not while the request that ended it may still be releasing it
          { updatedAt: { less_than: before } },
        ],
      },
      depth: 0,
      pagination: false,
      ...asCommerce,
    });

    // One failing release mustn't hold up the others; it is retried on the next run
    const results = await Promise.allSettled(
      docs.map(
        async (checkout) =>
          await release(
            checkout,
            checkout.state === "completed" ? "sold" : "available"
          )
      )
    );

    for (const [index, result] of results.entries()) {
      if (result.status === "rejected") {
        console.error(
          "Could not release Checkout",
          docs[index]?.id,
          result.reason instanceof Error ? result.reason.name : "unknown"
        );
      }
    }

    return results.filter(
      (result) => result.status === "fulfilled" && result.value
    ).length;
  }

  /**
   * Expires Checkouts whose Hold alarm should have fired, and finishes releases that were
   * interrupted after a Checkout ended.
   */
  async function sweepCheckouts(now: Date) {
    const before = new Date(now.getTime() - SWEEP_AFTER_MS).toISOString();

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

    const expired = await Promise.all(
      checkouts.docs.map(async ({ id }) => await expireCheckout(id))
    );

    return {
      expired: expired.filter(Boolean).length,
      releasesResumed: await resumeReleases(before),
    };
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
      await release(checkout, "sold");
    }

    return true;
  }

  return {
    abandonCheckout,
    expireCheckout,
    failCheckout,
    sweepCheckouts,
    complete,
  };
}
