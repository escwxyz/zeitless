import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";

import { abandonCheckout } from "@/modules/ecommerce/checkout/checkout.function";

function CheckoutCancelledPage() {
  const released = Route.useLoaderData();

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-16">
      <h1 className="text-2xl font-semibold">
        {released ? "Checkout cancelled" : "Check your Order status"}
      </h1>
      <p>
        {released
          ? "We released the Pieces we were holding for you. You can still buy them if they’re available."
          : "We couldn’t confirm that this Checkout was cancelled. If you already paid, check your email for an Order confirmation before trying again."}
      </p>
      <Link className="underline" to="/cart">
        Back to your Cart
      </Link>
    </main>
  );
}

export const Route = createFileRoute("/_frontend/checkout/cancelled")({
  validateSearch: z.object({
    checkout: z.string().optional(),
    token: z.string().optional(),
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ deps: { checkout, token } }) => {
    if (checkout !== undefined && token !== undefined) {
      return await abandonCheckout({ data: { checkout, token } });
    }

    return false;
  },
  component: CheckoutCancelledPage,
  head: () => ({ meta: [{ title: "Checkout status" }] }),
});
