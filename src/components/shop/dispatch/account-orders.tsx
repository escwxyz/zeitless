import { CaretDownIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@ui-sdk/react/accordion";

import { LocalTime } from "@/components/shop/local-time";
import type { OrderView } from "@/modules/ecommerce/orders/order-view.server";
import { withdrawFromOrder } from "@/modules/ecommerce/orders/orders.function";
import { formatMoney } from "@/modules/ecommerce/pricing/money";

import { OrderDispatch } from "./order-dispatch";

export function AccountOrders({
  orders,
  readAt,
  emailVerified,
}: {
  orders: readonly OrderView[];
  readAt: string;
  emailVerified: boolean;
}) {
  const firstOrder = orders[0]?.orderNumber;

  if (orders.length === 0) {
    return (
      <div className="border-hairline flex flex-col items-start gap-5 border-t py-12">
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

  return (
    <Accordion
      className="border-hairline border-t"
      defaultValue={firstOrder === undefined ? [] : [firstOrder]}
    >
      {orders.map((order) => (
        <AccordionItem key={order.orderNumber} value={order.orderNumber}>
          <AccordionHeader>
            <AccordionTrigger className="py-5">
              <span className="flex flex-1 flex-wrap items-center gap-x-6 gap-y-1.5">
                <span className="meta-mono text-ink font-medium">
                  {order.orderNumber}
                </span>
                <span className="eyebrow text-accent">{order.stateLabel}</span>
                <span className="meta-mono text-ink-muted max-sm:hidden">
                  <LocalTime iso={order.paidAt} />
                </span>
                <span className="meta-mono text-ink ml-auto font-medium">
                  {formatMoney(order.total)}
                </span>
              </span>
              <CaretDownIcon
                aria-hidden="true"
                className="text-ink-muted size-4 shrink-0"
              />
            </AccordionTrigger>
          </AccordionHeader>
          <AccordionPanel className="pt-2 pb-8">
            <OrderDispatch
              onWithdraw={async (input) =>
                await withdrawFromOrder({
                  data: {
                    ...input,
                    access: { by: "account", orderNumber: order.orderNumber },
                  },
                })
              }
              order={order}
              readAt={readAt}
            />
          </AccordionPanel>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
