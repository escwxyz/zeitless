import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { z } from "zod";

import { abandonCheckout } from "@/modules/ecommerce/checkout/checkout.function";
import { captureOnce } from "@/modules/system/analytics/analytics";
import { pageSeo } from "@/modules/system/site/seo";

function CheckoutCancelledPage() {
  const released = Route.useLoaderData();
  const { checkout } = Route.useSearch();

  useEffect(() => {
    if (released && checkout !== undefined) {
      captureOnce(checkout, "checkout:payment_cancel", {});
    }
  }, [checkout, released]);

  return (
    <main
      className="mx-auto flex w-full max-w-2xl flex-col items-start gap-6 px-5 py-20 md:py-28"
      id="main"
    >
      <span className="eyebrow border-hairline-strong bg-surface-subtle text-ink-secondary inline-flex items-center border px-3.5 py-1.5">
        {released ? "Hold Released" : "Status Unconfirmed"}
      </span>
      <h1 className="font-editorial text-display text-ink">
        {released ? "Checkout cancelled." : "Check your Order status."}
      </h1>
      <p className="text-ink-secondary max-w-[56ch] text-base leading-relaxed text-pretty">
        {released
          ? "We released the Hold on your Pieces so they returned to Available. You can still purchase them from your Cart if they have not been claimed."
          : "We could not confirm whether this Checkout was cancelled. If you already completed payment, check your email for an Order confirmation before trying again."}
      </p>
      <div className="flex flex-wrap gap-3 pt-2">
        <Link className="btn-primary" to="/cart">
          Return to Cart
        </Link>
        <Link className="btn-secondary" to="/shop">
          Browse Catalogue
        </Link>
      </div>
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
  head: ({ matches }) =>
    pageSeo(matches, { title: "Checkout Status", noIndex: true }),
});
