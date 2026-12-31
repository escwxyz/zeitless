import { CheckCircleIcon } from "@phosphor-icons/react";
import { useRouter } from "@tanstack/react-router";
import { useState } from "react";

import { LocalTime } from "@/components/shop/local-time";
import type { OrderView } from "@/modules/ecommerce/orders/order-view.server";
import { WITHDRAWAL_DAYS } from "@/modules/ecommerce/orders/withdrawal-period";
import type { WithdrawalView } from "@/modules/ecommerce/orders/withdrawal-view.server";

import { WithdrawalForm } from "./withdrawal-form";
import type { Withdraw } from "./withdrawal-form";

/** The Withdrawals the shop already has for an Order. */
export function WithdrawalsMade({ made }: Pick<WithdrawalView, "made">) {
  if (made.length === 0) {
    return null;
  }

  return (
    <ul className="flex flex-col gap-3">
      {made.map((withdrawal) => (
        <li className="flex items-start gap-3 text-sm" key={withdrawal.id}>
          <CheckCircleIcon
            aria-hidden="true"
            className="text-status-ok mt-0.5 size-4 shrink-0"
            weight="fill"
          />
          <span className="text-ink-secondary">
            <span className="text-ink">{withdrawal.pieces.join(" · ")}</span>
            <br />
            Withdrawal received <LocalTime iso={withdrawal.notifiedAt} />
            {withdrawal.refunded ? " · Refunded" : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function OrderWithdrawal({
  onWithdraw,
  order,
}: {
  order: OrderView;
  onWithdraw: Withdraw;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { endsAt, made, pieces, problem } = order.withdrawal;

  // A Cancelled Order is refunded anyway, and until the Cancellation Window closes the Customer
  // can cancel, which refunds them at once
  if (order.state === "cancelled" || order.cancellable) {
    return null;
  }

  return (
    <section
      aria-labelledby={`withdrawal-${order.orderNumber}`}
      className="border-hairline bg-surface-subtle flex flex-col gap-4 border p-5"
    >
      <h3 className="eyebrow text-ink" id={`withdrawal-${order.orderNumber}`}>
        Withdrawal
      </h3>

      <WithdrawalsMade made={made} />

      {problem === null ? null : (
        <p className="text-ink-secondary text-sm">{problem}</p>
      )}

      {problem === null && pieces.length > 0 ? (
        <>
          <p className="text-ink-secondary text-sm leading-relaxed text-pretty">
            You can withdraw from this purchase without giving a reason{" "}
            {endsAt === null ? (
              `until ${WITHDRAWAL_DAYS} days after your last Shipment arrives`
            ) : (
              <>
                until the end of <LocalTime dateOnly iso={endsAt} />, or of the
                next working day if that is a weekend or public holiday
              </>
            )}
            . You pay the return postage, and we deduct any loss in value from
            wearing a Piece beyond trying it on.
          </p>
          {open ? (
            <WithdrawalForm
              defaultName={order.shippingAddress.name}
              email={order.email}
              onBack={() => {
                setOpen(false);
              }}
              onWithdraw={async (input) => {
                const error = await onWithdraw(input);

                if (error === null) {
                  setOpen(false);
                  await router.invalidate();
                }

                return error;
              }}
              orderNumber={order.orderNumber}
              pieces={pieces}
            />
          ) : (
            <button
              className="btn-secondary self-start"
              onClick={() => {
                setOpen(true);
              }}
              type="button"
            >
              Withdraw from contract
            </button>
          )}
        </>
      ) : null}
    </section>
  );
}
