import { CheckCircleIcon } from "@phosphor-icons/react";
import {
  createFileRoute,
  getRouteApi,
  Link,
  useRouter,
} from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";

import { OrderReceipt } from "@/components/shop/dispatch/order-receipt";
import { useEmptyCart } from "@/hooks/use-cart";
import { confirmCheckout } from "@/modules/ecommerce/checkout/checkout.function";
import type { CheckoutConfirmation } from "@/modules/ecommerce/checkout/checkout.function";
import { captureOnce } from "@/modules/system/analytics/analytics";
import { totalProperties } from "@/modules/system/analytics/analytics-events";
import { pageSeo } from "@/modules/system/site/seo";

const route = getRouteApi("/_frontend/checkout/complete");

const RETRY_MS = 4000;
const MAX_RETRIES = 8;

/** Asks again while the payment is still being recorded, for about half a minute. */
function useRetryWhile(pending: boolean) {
  const router = useRouter();
  const [retries, setRetries] = useState(0);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    if (pending && retries < MAX_RETRIES) {
      timer = setTimeout(() => {
        setRetries(retries + 1);
        void router.invalidate({
          filter: ({ routeId }) => routeId === "/_frontend/checkout/complete",
        });
      }, RETRY_MS);
    }

    return () => {
      clearTimeout(timer);
    };
  }, [pending, retries, router]);
}

function Message({ confirmation }: { confirmation: CheckoutConfirmation }) {
  if (
    confirmation.kind === "paid" &&
    confirmation.order.state === "cancelled"
  ) {
    return (
      <h1 className="font-editorial text-display text-ink">
        This Order was cancelled.
      </h1>
    );
  }

  if (confirmation.kind === "paid") {
    return (
      <>
        <span className="eyebrow border-status-ok/35 bg-status-ok-soft text-status-ok inline-flex items-center gap-2 border px-3.5 py-1.5">
          <CheckCircleIcon
            aria-hidden="true"
            className="size-4"
            weight="fill"
          />
          Order {confirmation.order.stateLabel}
        </span>
        <h1 className="font-editorial text-display text-ink">
          It&apos;s <em className="font-normal italic">yours</em>.
        </h1>
        <p className="text-ink-secondary max-w-[56ch] text-base leading-relaxed text-pretty">
          We are emailing your Order confirmation to {confirmation.email}, with
          a private link to track your Shipments. The same link lets you cancel
          for a full refund within an hour of paying.
        </p>
      </>
    );
  }

  const pending = confirmation.kind === "pending";

  return (
    <>
      <span className="eyebrow border-hairline-strong bg-surface-subtle text-ink-secondary inline-flex items-center border px-3.5 py-1.5">
        {pending ? "Confirming Payment" : "Status Unconfirmed"}
      </span>
      <h1 className="font-editorial text-display text-ink">
        {pending ? "Almost yours." : "Check your Order status."}
      </h1>
      <output className="text-ink-secondary block max-w-[56ch] text-base leading-relaxed text-pretty">
        {pending
          ? "We are waiting for your payment to be confirmed. Your Pieces stay Held meanwhile, and we email your Order confirmation as soon as it is. You don't need to pay again."
          : "We could not find an Order for this payment. If you completed payment, check your email for an Order confirmation before trying again."}
      </output>
    </>
  );
}

function CheckoutCompletePage() {
  const confirmation = route.useLoaderData();
  const emptyCart = useEmptyCart();
  const { kind } = confirmation;

  useRetryWhile(kind === "pending");

  useEffect(() => {
    if (kind !== "unconfirmed") {
      emptyCart();
    }
  }, [emptyCart, kind]);

  useEffect(() => {
    if (confirmation.kind === "paid") {
      const { lines, orderNumber, total } = confirmation.order;

      captureOnce(
        orderNumber,
        "checkout:order_create",
        totalProperties(total, lines.length)
      );
    }
  }, [confirmation]);

  return (
    <main
      className="mx-auto flex w-full max-w-2xl flex-col items-start gap-6 px-5 py-20 md:py-28"
      id="main"
    >
      <Message confirmation={confirmation} />
      {confirmation.kind === "paid" ? (
        <OrderReceipt order={confirmation.order} />
      ) : null}
      <div className="flex flex-wrap gap-3 pt-2">
        <Link className="btn-primary" to="/shop">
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
  validateSearch: z.object({ session_id: z.string().optional() }),
  loaderDeps: ({ search }) => search,
  loader: async ({
    deps: { session_id: session },
  }): Promise<CheckoutConfirmation> =>
    session === undefined || session === ""
      ? { kind: "unconfirmed" }
      : await confirmCheckout({ data: { session } }),
  preload: false,
  component: CheckoutCompletePage,
  head: ({ matches }) =>
    pageSeo(matches, { title: "Checkout Status", noIndex: true }),
});
