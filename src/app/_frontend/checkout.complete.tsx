import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";

import { useEmptyCart } from "@/hooks/use-cart";

function CheckoutCompletePage() {
  const emptyCart = useEmptyCart();

  // The Cart's Pieces are paid for
  useEffect(() => {
    emptyCart();
  }, [emptyCart]);

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-16">
      <h1 className="text-2xl font-semibold">Thank you</h1>
      <p>
        Your payment went through. We&apos;re emailing your Order confirmation,
        with a private link to your Order. You can cancel it there for a full
        refund within the next hour.
      </p>
      <Link className="underline" to="/">
        Keep browsing
      </Link>
    </main>
  );
}

export const Route = createFileRoute("/_frontend/checkout/complete")({
  component: CheckoutCompletePage,
  head: () => ({ meta: [{ title: "Thank you" }] }),
});
