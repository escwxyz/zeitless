import { createFileRoute, getRouteApi } from "@tanstack/react-router";

import { OrderDispatch } from "@/components/shop/dispatch/order-dispatch";
import { OffTheLine } from "@/components/shop/off-the-line";
import {
  cancelOrder,
  getOrderByLink,
  withdrawFromOrder,
} from "@/modules/ecommerce/orders/orders.function";
import { pageSeo } from "@/modules/system/site/seo";

const route = getRouteApi("/_frontend/orders/$token");

function OrderPage() {
  const { order, readAt } = route.useLoaderData();
  const { token } = route.useParams();

  return (
    <main
      className="mx-auto flex max-w-[1440px] flex-col gap-10 px-5 pt-12 pb-16 md:px-10 md:pt-16"
      id="main"
    >
      <header className="border-hairline flex flex-col gap-3 border-b pb-8">
        <p className="eyebrow text-ink-muted">Order Dispatch</p>
        <h1 className="font-editorial text-display text-ink">
          {order.stateLabel}
        </h1>
        <p className="meta-mono text-ink-secondary">
          Order {order.orderNumber}
        </p>
      </header>

      <OrderDispatch
        onCancel={async () =>
          await cancelOrder({ data: { by: "link", token } })
        }
        onWithdraw={async (input) =>
          await withdrawFromOrder({
            data: { ...input, access: { by: "link", token } },
          })
        }
        order={order}
        readAt={readAt}
      />
    </main>
  );
}

export const Route = createFileRoute("/_frontend/orders/$token")({
  loader: async ({ params }) =>
    await getOrderByLink({ data: { token: params.token } }),
  component: OrderPage,
  // Set here so a missing one keeps the header and footer
  notFoundComponent: OffTheLine,
  head: ({ loaderData, matches }) =>
    pageSeo(matches, {
      title: `Order ${loaderData?.order.orderNumber ?? ""}`,
      noIndex: true,
    }),
});
