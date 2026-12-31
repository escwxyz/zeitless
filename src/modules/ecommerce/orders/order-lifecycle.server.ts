import { createOrderCancellation } from "./order-cancellation.server";
import type { OrderCancellationDeps } from "./order-cancellation.server";
import { createOrderFulfilment } from "./order-fulfilment.server";
import type { OrderFulfilmentDeps } from "./order-fulfilment.server";
import { createGuestAccess } from "./order-guest-access.server";
import { createShipments } from "./shipments.server";
import type { ShipmentsDeps } from "./shipments.server";
import { createWithdrawalRequests } from "./withdrawal-request.server";
import type { WithdrawalRequestDeps } from "./withdrawal-request.server";
import { createWithdrawals } from "./withdrawals.server";
import type { WithdrawalDeps } from "./withdrawals.server";

export type { CancelledBy } from "./order-cancellation.server";

export type OrderLifecycleDeps = OrderCancellationDeps &
  OrderFulfilmentDeps &
  ShipmentsDeps &
  WithdrawalDeps &
  WithdrawalRequestDeps;

/** Everything that happens to an Order after payment, up to its Withdrawal. */
export function createOrderLifecycle(deps: OrderLifecycleDeps) {
  return {
    ...createOrderCancellation(deps),
    ...createOrderFulfilment(deps),
    ...createShipments(deps),
    ...createGuestAccess(deps),
    ...createWithdrawals(deps),
    ...createWithdrawalRequests(deps),
  };
}
