import { createCheckoutEnding } from "./checkout-ending.server";
import type { CheckoutEndingDeps } from "./checkout-ending.server";
import { createCheckoutStart } from "./checkout-start.server";
import type { CheckoutStartDeps } from "./checkout-start.server";
import { findCheckout } from "./checkouts.server";
import type { Holds } from "./holds.port";

export { HOLD_MINUTES } from "./checkout-start.server";

export type { Cart, Customer, StartCheckoutResult } from "./checkout.type";

export type CheckoutDeps = CheckoutStartDeps &
  CheckoutEndingDeps & { holds: Pick<Holds, "startCheckout"> };

/** Checkout owns Holds: it places them when it starts and releases them however it ends. */
export function createCheckout(deps: CheckoutDeps) {
  return {
    /** Goes through the Customer's coordinator, which ends their previous Checkout first. */
    startCheckout: deps.holds.startCheckout,
    ...createCheckoutStart(deps),
    ...createCheckoutEnding(deps),
    findCheckout: async (id: string) => await findCheckout(deps.payload, id),
  };
}
