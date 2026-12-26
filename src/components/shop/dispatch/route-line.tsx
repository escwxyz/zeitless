import { Fragment } from "react";

import { cn } from "@/lib/utils";
import type { OrderView } from "@/modules/ecommerce/orders/order-view.server";

const STOPS = ["Paid", "Confirmed", "Shipped", "Delivered"];

const REACHED: Record<OrderView["state"], number> = {
  paid: 0,
  confirmed: 1,
  shipped: 2,
  delivered: 3,
  cancelled: 0,
};

function stopTextClass(current: boolean, done: boolean) {
  if (current) {
    return "text-accent";
  }

  return done ? "text-ink" : "text-ink-muted";
}

export function RouteLine({ order }: { order: OrderView }) {
  const cancelled = order.state === "cancelled";
  const reached = REACHED[order.state];

  return (
    <div className="relative px-3 py-4 sm:px-4">
      <ol aria-label="Order progress" className="flex items-start">
        {STOPS.map((stop, index) => {
          const done = !cancelled && index <= reached;
          const current = !cancelled && index === reached;

          return (
            <Fragment key={stop}>
              {index === 0 ? null : (
                <li aria-hidden="true" className="relative mt-2 h-px flex-1">
                  <span className="border-hairline-strong absolute inset-0 border-t border-dashed" />
                  {done ? (
                    <span className="bg-ink absolute inset-0 h-0.5 -translate-y-px" />
                  ) : null}
                </li>
              )}
              <li
                aria-current={current ? "step" : undefined}
                className="flex w-0 flex-col items-center gap-2.5"
              >
                {current ? (
                  <span className="border-accent bg-surface-elevated flex size-4 items-center justify-center rounded-full border">
                    <span className="status-dot" />
                  </span>
                ) : (
                  <span
                    className={cn(
                      "size-3.5 shrink-0 rounded-full border",
                      done
                        ? "border-ink bg-ink"
                        : "border-hairline-strong bg-surface"
                    )}
                  />
                )}
                <span
                  className={cn(
                    "eyebrow route-stop-label whitespace-nowrap",
                    stopTextClass(current, done)
                  )}
                >
                  {stop}
                </span>
              </li>
            </Fragment>
          );
        })}
      </ol>
      {cancelled ? (
        <span className="eyebrow border-accent bg-surface-elevated text-accent absolute top-1 left-1/2 -translate-x-1/2 border px-3 py-1">
          Cancelled
        </span>
      ) : null}
    </div>
  );
}
