import { normalizeEmail } from "@/lib/email";
import { CommerceError } from "@/modules/ecommerce/commerce/commerce-error";
import type { Currency } from "@/modules/ecommerce/pricing/currencies";

import type { Cart, Customer, StartCheckoutResult } from "./checkout.type";
import type { CustomerCheckouts } from "./customer-checkouts.do";
import type { PieceHold } from "./piece-hold.do";

/** The commerce module's view of the Hold coordinators. See ADR-0001. */
export interface Holds {
  /** Places a Hold on one Piece for a Checkout. `false` if another Checkout holds it. */
  place: (
    pieceId: string,
    checkoutId: string,
    expiresAt: Date
  ) => Promise<boolean>;
  /** Ends a Checkout's Hold on one Piece. Does nothing if the Checkout doesn't hold it. */
  release: (pieceId: string, checkoutId: string) => Promise<void>;
  startCheckout: (
    customer: Customer,
    cart: Cart,
    currency: Currency
  ) => Promise<StartCheckoutResult>;
}

export function durableObjectHolds({
  pieces,
  customers,
}: {
  pieces: DurableObjectNamespace<PieceHold>;
  customers: DurableObjectNamespace<CustomerCheckouts>;
}): Holds {
  const piece = (pieceId: string) => pieces.get(pieces.idFromName(pieceId));

  return {
    place: async (pieceId, checkoutId, expiresAt) =>
      await piece(pieceId).place(checkoutId, expiresAt.getTime()),
    release: async (pieceId, checkoutId) => {
      await piece(pieceId).release(checkoutId);
    },
    async startCheckout(customer, cart, currency) {
      const key = normalizeEmail(customer.email);

      const result = await customers
        .get(customers.idFromName(key))
        .start(customer, cart, currency);

      if ("error" in result) {
        throw new CommerceError(result.error, result.message);
      }

      return result;
    },
  };
}
