import {
  createFileRoute,
  getRouteApi,
  useRouter,
} from "@tanstack/react-router";

import { useFormSubmit } from "@/hooks/use-form-submit";
import { OrderDetails } from "@/modules/ecommerce/orders/order-details.component";
import {
  cancelOrderByLink,
  getOrderByLink,
} from "@/modules/ecommerce/orders/orders.function";

const route = getRouteApi("/_frontend/orders/$token");

function OrderPage() {
  const order = route.useLoaderData();
  const { token } = route.useParams();
  const router = useRouter();
  const closes = new Date(order.cancellationWindowClosesAt);

  const { error, onSubmit, pending } = useFormSubmit(async () => {
    const failure = await cancelOrderByLink({ data: { token } });
    await router.invalidate();

    return failure;
  });

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-8">
      <OrderDetails order={order} />
      {order.cancellable ? (
        <form className="flex flex-col gap-2" onSubmit={onSubmit}>
          <p>
            You can cancel this Order for a full refund until{" "}
            <time dateTime={order.cancellationWindowClosesAt}>
              {closes.toLocaleString("en", {
                timeStyle: "short",
                dateStyle: "medium",
              })}
            </time>
            . After that we start packing it.
          </p>
          <button
            className="self-start rounded border px-3 py-2 disabled:opacity-50"
            disabled={pending}
            type="submit"
          >
            Cancel my Order
          </button>
          {error === null ? null : (
            <p className="text-destructive" role="alert">
              {error}
            </p>
          )}
        </form>
      ) : null}
      <p className="text-muted-foreground text-sm">
        You may withdraw from this purchase within 14 days of receiving its last
        Piece by emailing us. You pay the return postage, and we may deduct any
        loss in value.
      </p>
    </main>
  );
}

export const Route = createFileRoute("/_frontend/orders/$token")({
  loader: async ({ params }) =>
    await getOrderByLink({ data: { token: params.token } }),
  component: OrderPage,
  head: () => ({
    meta: [
      { title: "Your Order" },
      // A private link: keep it out of search engines
      { name: "robots", content: "noindex" },
    ],
  }),
});
