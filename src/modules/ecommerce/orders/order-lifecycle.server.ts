import { createOrderCancellation } from "./order-cancellation.server";
import type { OrderCancellationDeps } from "./order-cancellation.server";
import { createOrderFulfilment } from "./order-fulfilment.server";
import type { OrderFulfilmentDeps } from "./order-fulfilment.server";
import { createGuestAccess } from "./order-guest-access.server";
import { createWithdrawals } from "./withdrawals.server";
import type { WithdrawalDeps } from "./withdrawals.server";

export type { CancelledBy } from "./order-cancellation.server";

export type OrderLifecycleDeps = OrderCancellationDeps &
  OrderFulfilmentDeps &
  WithdrawalDeps;

/** Everything that happens to an Order after payment, up to its Withdrawal. */
export function createOrderLifecycle(deps: OrderLifecycleDeps) {
  return {
    ...createOrderCancellation(deps),
    ...createOrderFulfilment(deps),
    ...createGuestAccess(deps),
    ...createWithdrawals(deps),
  };
}
