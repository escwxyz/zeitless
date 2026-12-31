import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { WithdrawalsMade } from "@/components/shop/dispatch/order-withdrawal";
import { WithdrawalForm } from "@/components/shop/dispatch/withdrawal-form";
import { useFormSubmit } from "@/hooks/use-form-submit";
import {
  findOrderToWithdraw,
  withdrawFromOrder,
} from "@/modules/ecommerce/orders/orders.function";
import { WITHDRAWAL_DAYS } from "@/modules/ecommerce/orders/withdrawal-period";
import { withdrawalLookupForm } from "@/modules/ecommerce/orders/withdrawal.schema";
import { useHumanCheck } from "@/modules/system/human-check/use-human-check.component";
import { pageSeo } from "@/modules/system/site/seo";

type FoundOrder = NonNullable<
  Awaited<ReturnType<typeof findOrderToWithdraw>>["order"]
>;

const NOT_FOUND =
  "We can't find an Order with this number and email address. Check both against your confirmation email. If they are right, write to us instead: an email is enough to withdraw.";

function OrderLookup({
  human: { start, withToken },
  onFound,
}: {
  human: ReturnType<typeof useHumanCheck>;
  onFound: (order: FoundOrder) => void;
}) {
  const { error, onSubmit, pending } = useFormSubmit(async (formData) => {
    const form = withdrawalLookupForm.safeParse(Object.fromEntries(formData));

    if (!form.success) {
      return form.error.issues[0]?.message ?? NOT_FOUND;
    }

    return await withToken(async (token) => {
      const { error: refused, order } = await findOrderToWithdraw({
        data: { ...form.data, token },
      });

      if (order !== null) {
        onFound(order);
      }

      return refused ?? (order === null ? NOT_FOUND : null);
    });
  });

  return (
    <form
      className="border-hairline bg-surface-elevated flex flex-col gap-5 border p-6 sm:p-8"
      onSubmit={onSubmit}
    >
      <div className="flex flex-col gap-1.5">
        <label className="eyebrow text-ink-muted" htmlFor="withdraw-order">
          Order Number
        </label>
        <input
          autoCapitalize="characters"
          autoComplete="off"
          className="editorial-input"
          id="withdraw-order"
          name="orderNumber"
          onFocus={start}
          placeholder="Z270301-FGHJK"
          required
          type="text"
        />
        <span className="field-error-text">
          It is in your confirmation email, and starts with Z.
        </span>
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="eyebrow text-ink-muted" htmlFor="withdraw-email">
          Email Address
        </label>
        <input
          autoComplete="email"
          className="editorial-input"
          id="withdraw-email"
          name="email"
          onFocus={start}
          placeholder="you@example.com"
          required
          type="email"
        />
        <span className="field-error-text">
          Enter the email address you ordered with.
        </span>
      </div>

      {error === null ? null : (
        <p className="text-accent text-sm font-medium text-pretty" role="alert">
          {error}
        </p>
      )}

      <button
        className="btn-primary self-start"
        disabled={pending}
        type="submit"
      >
        {pending ? "Looking…" : "Find my Order"}
      </button>
    </form>
  );
}

function WithdrawPage() {
  const human = useHumanCheck("withdrawal");
  const [order, setOrder] = useState<FoundOrder | null>(null);
  const [sent, setSent] = useState(false);

  const goBack = () => {
    setOrder(null);
  };

  return (
    <main
      className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-5 py-20 md:py-28"
      id="main"
    >
      <header className="flex flex-col gap-4">
        <h1 className="font-editorial text-display text-ink">
          {sent ? "We have your withdrawal." : "Withdraw from contract"}
        </h1>
        <p
          aria-live="polite"
          className="text-ink-secondary max-w-[56ch] text-base leading-relaxed text-pretty"
        >
          {sent
            ? `We are emailing the confirmation to ${order?.email ?? "you"}. It says what happens next.`
            : `You can withdraw from a purchase until ${WITHDRAWAL_DAYS} days after its last Shipment arrived. You don't have to say why.`}
        </p>
      </header>

      {order === null ? <OrderLookup human={human} onFound={setOrder} /> : null}

      {order === null || sent ? null : (
        <section
          aria-label={`Order ${order.orderNumber}`}
          className="border-hairline bg-surface-elevated flex flex-col gap-5 border p-6 sm:p-8"
        >
          <WithdrawalsMade made={order.withdrawal.made} />
          {order.withdrawal.problem === null &&
          order.withdrawal.pieces.length > 0 ? (
            <WithdrawalForm
              email={order.email}
              onBack={goBack}
              onWithdraw={async (input) =>
                await human.withToken(async (token) => {
                  const error = await withdrawFromOrder({
                    data: {
                      ...input,
                      access: {
                        by: "email",
                        orderNumber: order.orderNumber,
                        email: order.email,
                        token,
                      },
                    },
                  });

                  setSent(error === null);

                  return error;
                })
              }
              orderNumber={order.orderNumber}
              pieces={order.withdrawal.pieces}
            />
          ) : (
            <>
              <p className="text-ink text-sm text-pretty">
                {order.withdrawal.problem ??
                  "You have already withdrawn from every Piece of this Order."}
              </p>
              <button
                className="btn-secondary self-start"
                onClick={goBack}
                type="button"
              >
                Back
              </button>
            </>
          )}
        </section>
      )}
      {human.widget}
    </main>
  );
}

export const Route = createFileRoute("/_frontend/withdraw")({
  component: WithdrawPage,
  head: ({ matches }) => pageSeo(matches, { title: "Withdraw from contract" }),
});
