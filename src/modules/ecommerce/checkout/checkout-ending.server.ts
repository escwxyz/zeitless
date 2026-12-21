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
  moves: Pick<StateMoves, "checkout" | "eachPiece">;
  clock: Clock;
}

/** How a Checkout ends: abandoned, expired, failed or completed. Each one releases its Holds. */
export function createCheckoutEnding({
  payload,
  holds,
  payments,
  moves,
  clock,
}: CheckoutEndingDeps) {
  async function releaseCheckout(
    checkout: Checkout,
    to: "abandoned" | "expired"
  ) {
    if (!(await moves.checkout(checkout.id, ["active"], to))) {
      return false;
    }

    const pieceIds = linePieces(checkout.lines);
    await releaseHolds(holds, pieceIds, checkout.id);
    await moves.eachPiece(pieceIds, "held", "available");

    return true;
  }

  // A verified failure is terminal even for a completed, unpaid Stripe session.
  async function failCheckout(id: string, sessionId: string) {
    const checkout = await findCheckout(payload, id);

    if (checkout?.stripeSessionId !== sessionId) {
      return false;
    }

    return await releaseCheckout(checkout, "expired");
  }

  async function endCheckout(id: string, to: "abandoned" | "expired") {
    const checkout = await findCheckout(payload, id);

    if (checkout?.state !== "active") {
      return false;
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

    return await releaseCheckout(checkout, to);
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

  async function sweepCheckouts(now: Date) {
    const checkouts = await payload.find({
      collection: "checkouts",
      where: {
        and: [
          { state: { equals: "active" } },
          {
            holdExpiresAt: {
              less_than: new Date(now.getTime() - SWEEP_AFTER_MS).toISOString(),
            },
          },
        ],
      },
      depth: 0,
      pagination: false,
      ...asCommerce,
    });

    const results = await Promise.all(
      checkouts.docs.map(async ({ id }) => await expireCheckout(id))
    );

    return results.filter(Boolean).length;
  }

  async function complete(checkout: Checkout) {
    // Settlement can resume after the state move but before releasing the Holds.
    if (
      checkout.state !== "completed" &&
      !(await moves.checkout(checkout.id, ["active"], "completed"))
    ) {
      return false;
    }

    const pieceIds = linePieces(checkout.lines);
    await releaseHolds(holds, pieceIds, checkout.id);
    await moves.eachPiece(pieceIds, "held", "sold");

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
