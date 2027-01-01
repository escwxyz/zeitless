import type { BasePayload } from "payload";

import { MINUTE_MS } from "@/lib/clock";
import type { Clock } from "@/lib/clock";
import { normalizeEmail } from "@/lib/email";
import { relationId } from "@/lib/relations";
import { hashToken, newToken } from "@/lib/tokens";
import {
  brandNames,
  findPieces,
} from "@/modules/ecommerce/catalogue/pieces.server";
import { CommerceError } from "@/modules/ecommerce/commerce/commerce-error";
import { asCommerce } from "@/modules/ecommerce/commerce/commerce.access";
import type { StateMoves } from "@/modules/ecommerce/commerce/state-moves.d1";
import { dropLimitBreach } from "@/modules/ecommerce/drops/drop-limits.server";
import type { PaymentPort } from "@/modules/ecommerce/payments/payment.port";
import { isCurrency } from "@/modules/ecommerce/pricing/currencies";
import type { Currency } from "@/modules/ecommerce/pricing/currencies";
import { exchangeRate } from "@/modules/ecommerce/pricing/exchange-rates.server";
import { shippingFor } from "@/modules/ecommerce/shipping/shipping-zones.server";
import type { Piece } from "@/payload-types";

import { checkoutAmounts } from "./checkout-amounts";
import { releaseHolds } from "./checkout-ending.server";
import type { Cart, Customer, StartCheckoutResult } from "./checkout.type";
import type { Holds } from "./holds.port";

/** How long a Checkout's Hold lasts: the shortest lifetime of a Stripe Checkout Session. */
export const HOLD_MINUTES = 30;

// Stripe refuses a session that expires sooner than 30 minutes after it is created, so the
// session outlives the Hold by a minute, and expiring the Checkout expires the session with it.
const SESSION_OUTLIVES_HOLD_MS = MINUTE_MS;

/** A Piece as Stripe's page and receipt name it: its Brands, then its title. */
function pieceName(
  title: string,
  brandIds: Piece["brands"],
  names: ReadonlyMap<string, string>
) {
  const brands = (brandIds ?? [])
    .map((brand) => names.get(relationId(brand) ?? ""))
    .filter((name) => name !== undefined);

  return [brands.join(" × "), title].filter((part) => part !== "").join(" ");
}

export interface CheckoutStartDeps {
  payload: BasePayload;
  holds: Pick<Holds, "place" | "release">;
  payments: Pick<PaymentPort, "createSession">;
  moves: Pick<StateMoves, "holdPieces" | "discardHolds">;
  clock: Clock;
  /** The storefront's origin, for Stripe's return URLs. */
  shopUrl: string;
}

export function createCheckoutStart({
  payload,
  holds,
  payments,
  moves,
  clock,
  shopUrl,
}: CheckoutStartDeps) {
  /**
   * Places a Hold on every Piece in the Cart, or on none of them, fixes the Converted Prices and
   * creates the Stripe Checkout Session. The Customer coordinator has already ended the previous Checkout.
   */
  async function startForCustomer(
    customer: Customer,
    cart: Cart,
    currency: Currency,
    checkoutId: string
  ): Promise<StartCheckoutResult> {
    const email = normalizeEmail(customer.email);
    const pieceIds = [...new Set(cart.pieces)];
    const { country, ...address } = cart.shippingAddress;

    if (pieceIds.length === 0) {
      throw new CommerceError("empty-cart", "Your Cart is empty.");
    }

    if (!isCurrency(currency)) {
      throw new CommerceError(
        "unsupported-currency",
        "Choose another currency."
      );
    }

    const [rate, zone] = await Promise.all([
      exchangeRate(payload, currency),
      shippingFor(payload, country, asCommerce),
    ]);

    if (zone === null) {
      throw new CommerceError("no-shipping", "The shop doesn't ship there.");
    }

    const quote = zone.quote({ currency, rate });
    const pieces = await findPieces(payload, pieceIds);
    const byId = new Map(pieces.map((piece) => [piece.id, piece]));

    const unavailable = pieceIds.filter(
      (id) => byId.get(id)?.state !== "available"
    );

    if (unavailable.length > 0) {
      return { kind: "unavailable", pieces: unavailable };
    }

    const breach = await dropLimitBreach(payload, email, pieces);

    if (breach !== null) {
      return breach;
    }

    const now = clock.now();
    const holdExpiresAt = new Date(now.getTime() + HOLD_MINUTES * MINUTE_MS);
    const abandonToken = newToken();

    const shippingAmount = quote.shipping.amount;

    const { lines, total } = checkoutAmounts(
      pieceIds,
      byId,
      currency,
      rate,
      shippingAmount
    );

    const checkout = await payload.create({
      collection: "checkouts",
      data: {
        id: checkoutId,
        state: "active",
        holdExpiresAt: holdExpiresAt.toISOString(),
        email,
        account: customer.accountId ?? null,
        currency,
        exchangeRate: rate,
        lines,
        country,
        shippingAddress: address,
        invoiceAddress: cart.invoiceAddress ?? undefined,
        shippingZone: zone.id,
        shippingAmount,
        total,
        abandonTokenHash: await hashToken(abandonToken),
      },
      ...asCommerce,
    });

    const discard = async () => {
      await payload.delete({
        collection: "checkouts",
        id: checkout.id,
        ...asCommerce,
      });
    };

    // A Hold on every Piece, or on none
    const placed = await Promise.all(
      pieceIds.map(async (id) => ({
        id,
        held: await holds.place(id, checkout.id, holdExpiresAt),
      }))
    );

    const refused = placed.filter(({ held }) => !held).map(({ id }) => id);

    if (
      refused.length > 0 ||
      !(await moves.holdPieces(pieceIds, checkout.id))
    ) {
      await releaseHolds(holds, pieceIds, checkout.id);
      await discard();

      const current = await findPieces(payload, pieceIds);

      const taken = current
        .filter(({ state }) => state !== "available")
        .map(({ id }) => id);

      return {
        kind: "unavailable",
        pieces: [...new Set([...refused, ...taken])],
      };
    }

    let session: { id: string; url: string };

    try {
      const brands = await brandNames(payload, pieces);

      session = await payments.createSession({
        checkoutId: checkout.id,
        email,
        currency,
        lines: lines.map(({ piece, amount }) => {
          const { title, brands: ids } = byId.get(piece)!;

          return { name: pieceName(title, ids, brands), amount };
        }),
        shipping: {
          name: quote.zone,
          amount: shippingAmount,
          address: cart.shippingAddress,
        },
        shippingNote: quote.dutiesOnDelivery
          ? "Import duties and taxes are paid on delivery."
          : undefined,
        expiresAt: new Date(holdExpiresAt.getTime() + SESSION_OUTLIVES_HOLD_MS),
        successUrl: `${shopUrl}/checkout/complete?session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${shopUrl}/checkout/cancelled?checkout=${checkout.id}&token=${abandonToken}`,
      });
    } catch (error) {
      await releaseHolds(holds, pieceIds, checkout.id);
      await moves.discardHolds(checkout.id);
      await discard();
      throw error;
    }

    await payload.update({
      collection: "checkouts",
      id: checkout.id,
      data: { stripeSessionId: session.id },
      ...asCommerce,
    });

    return { kind: "started", checkoutId: checkout.id, url: session.url };
  }

  return { startForCustomer };
}
