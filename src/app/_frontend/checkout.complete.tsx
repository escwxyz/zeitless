import { CheckCircleIcon } from "@phosphor-icons/react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";

import { useEmptyCart } from "@/hooks/use-cart";
import { pageTitle } from "@/modules/system/site/page-title";

function CheckoutCompletePage() {
  const emptyCart = useEmptyCart();

  useEffect(() => {
    emptyCart();
  }, [emptyCart]);

  return (
    <main
      className="mx-auto flex w-full max-w-2xl flex-col items-start gap-6 px-5 py-20 md:py-28"
      id="main"
    >
      <span className="eyebrow border-status-ok/35 bg-status-ok-soft text-status-ok inline-flex items-center gap-2 border px-3.5 py-1.5">
        <CheckCircleIcon aria-hidden="true" className="size-4" weight="fill" />
        Order Paid
      </span>
      <h1 className="font-editorial text-display text-ink">
        It&apos;s <em className="font-normal italic">yours</em>.
      </h1>
      <p className="text-ink-secondary max-w-[56ch] text-base leading-relaxed text-pretty">
        Your payment succeeded. We are emailing your Order confirmation with a
        private link to track your Shipments. Inside the next hour, your
        Cancellation Window remains open for a full refund.
      </p>
      <div className="flex flex-wrap gap-3 pt-2">
        <Link className="btn-primary" to="/">
          Back to Catalogue
        </Link>
        <Link className="btn-secondary" preload={false} to="/account">
          View Account
        </Link>
      </div>
    </main>
  );
}

export const Route = createFileRoute("/_frontend/checkout/complete")({
  component: CheckoutCompletePage,
  head: ({ matches }) => ({
    meta: [{ title: pageTitle(matches, "Order Paid") }],
  }),
});
