import { ArrowLeftIcon } from "@phosphor-icons/react";
import { createFileRoute, getRouteApi, Link } from "@tanstack/react-router";

import { AccountHeading } from "@/components/shop/account/account-heading";
import { signedInOnly } from "@/components/shop/account/signed-in-only";
import { OrderDispatch } from "@/components/shop/dispatch/order-dispatch";
import {
  cancelOrder,
  getAccountOrder,
  withdrawFromOrder,
} from "@/modules/ecommerce/orders/orders.function";
import { pageSeo } from "@/modules/system/site/seo";

const route = getRouteApi("/_frontend/_authed/account/orders/$orderNumber");

function AllOrders() {
  return (
    <Link
      className="link-editorial eyebrow text-ink-secondary self-start"
      to="/account/orders"
    >
      <ArrowLeftIcon aria-hidden="true" className="size-3.5" />
      All Orders
    </Link>
  );
}

function OrderPage() {
  const { order, readAt } = route.useLoaderData();
  const access = { by: "account", orderNumber: order.orderNumber } as const;

  return (
    <>
      <AllOrders />
      <AccountHeading
        aside={
          <span className="meta-mono text-ink-secondary">
            Order {order.orderNumber}
          </span>
        }
      >
        {order.stateLabel}
      </AccountHeading>
      <OrderDispatch
        onCancel={async () => await cancelOrder({ data: access })}
        onWithdraw={async (input) =>
          await withdrawFromOrder({ data: { ...input, access } })
        }
        order={order}
        readAt={readAt}
      />
    </>
  );
}

function NoSuchOrder() {
  return (
    <>
      <AllOrders />
      <AccountHeading>No such Order</AccountHeading>
      <p className="text-ink-secondary max-w-md text-sm text-pretty">
        Your Account has no Order with this number. One placed with another
        email address opens with the private link in its confirmation email.
      </p>
    </>
  );
}

export const Route = createFileRoute(
  "/_frontend/_authed/account/orders/$orderNumber"
)({
  loader: async ({ location, params }) =>
    await signedInOnly(getAccountOrder({ data: params }), location),
  component: OrderPage,
  notFoundComponent: NoSuchOrder,
  head: ({ matches, params }) =>
    pageSeo(matches, { title: `Order ${params.orderNumber}`, noIndex: true }),
});
