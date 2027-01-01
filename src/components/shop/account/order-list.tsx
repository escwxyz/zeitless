import { ArrowRightIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";

import { LocalTime } from "@/components/shop/local-time";
import { cn } from "@/lib/utils";
import type { OrderListing } from "@/modules/ecommerce/orders/account-orders.server";
import { formatMoney } from "@/modules/ecommerce/pricing/money";

/** An Account's Orders, each leading to its own page. */
export function OrderList({ orders }: { orders: readonly OrderListing[] }) {
  return (
    <ul className="flex flex-col">
      {orders.map((order) => (
        <li className="border-hairline border-b" key={order.orderNumber}>
          <Link
            className="group hover:bg-surface-subtle -mx-3 flex items-center gap-5 px-3 py-6 transition-colors"
            params={{ orderNumber: order.orderNumber }}
            to="/account/orders/$orderNumber"
          >
            <span className="flex min-w-0 flex-1 flex-col gap-2">
              <span className="flex flex-wrap items-center gap-x-5 gap-y-1">
                <span className="meta-mono text-ink font-medium">
                  {order.orderNumber}
                </span>
                <span
                  className={cn(
                    "eyebrow",
                    order.state === "delivered" || order.state === "cancelled"
                      ? "text-ink-muted"
                      : "text-accent"
                  )}
                >
                  {order.stateLabel}
                </span>
              </span>
              <span className="text-ink line-clamp-2 text-base">
                {order.pieces.join(" · ")}
              </span>
              <span className="meta-mono text-ink-muted">
                <LocalTime dateOnly iso={order.paidAt} />
              </span>
            </span>
            <span className="meta-mono text-ink shrink-0 text-sm font-medium">
              {formatMoney(order.total)}
            </span>
            <ArrowRightIcon
              aria-hidden="true"
              className="text-ink-muted group-hover:text-ink size-4 shrink-0 transition-colors max-sm:hidden"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function NoOrders({ emailVerified }: { emailVerified: boolean }) {
  return (
    <div className="flex flex-col items-start gap-5 py-6">
      <p className="text-ink-secondary max-w-md text-sm text-pretty">
        {emailVerified
          ? "No Orders placed with this email yet. Explore the current archive catalogue to find one-of-one Pieces."
          : "Confirm your email address to see Orders placed with it, including earlier Guest Orders. Sign out and back in with an emailed code."}
      </p>
      <Link className="btn-primary btn-sm" to="/shop">
        Browse Catalogue
      </Link>
    </div>
  );
}
