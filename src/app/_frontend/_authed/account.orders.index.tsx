import { createFileRoute, getRouteApi } from "@tanstack/react-router";

import { AccountHeading } from "@/components/shop/account/account-heading";
import { NoOrders, OrderList } from "@/components/shop/account/order-list";
import { signedInOnly } from "@/components/shop/account/signed-in-only";
import { getAccountOrders } from "@/modules/ecommerce/orders/orders.function";
import { pageSeo } from "@/modules/system/site/seo";

const route = getRouteApi("/_frontend/_authed/account/orders/");

function OrdersPage() {
  const { currentUser } = route.useRouteContext();
  const orders = route.useLoaderData();

  return (
    <>
      <AccountHeading
        aside={
          <span className="meta-mono text-ink-muted">
            {String(orders.length).padStart(2, "0")}{" "}
            {orders.length === 1 ? "Order" : "Orders"}
          </span>
        }
      >
        Your Orders
      </AccountHeading>
      {orders.length === 0 ? (
        <NoOrders emailVerified={currentUser.emailVerified} />
      ) : (
        <div className="-mt-8">
          <OrderList orders={orders} />
        </div>
      )}
    </>
  );
}

export const Route = createFileRoute("/_frontend/_authed/account/orders/")({
  loader: async ({ location }) =>
    await signedInOnly(getAccountOrders(), location),
  // Loading attaches Guest Orders to the Account, which a hover must not do
  preload: false,
  component: OrdersPage,
  head: ({ matches }) =>
    pageSeo(matches, { title: "Your Orders", noIndex: true }),
});
