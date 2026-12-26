import { LockSimpleIcon } from "@phosphor-icons/react";
import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";

import { pad2, timeLeft } from "@/components/shop/countdown";
import { useFormSubmit } from "@/hooks/use-form-submit";
import { useServerNow } from "@/hooks/use-now";
import type { OrderView } from "@/modules/ecommerce/orders/order-view.server";

const WINDOW_MS = 60 * 60 * 1000;

export function CancellationWindow({
  order,
  readAt,
  onCancel,
}: {
  order: OrderView;
  readAt: string;
  onCancel?: () => Promise<string | null>;
}) {
  const router = useRouter();
  const now = useServerNow(readAt);
  const closes = Date.parse(order.cancellationWindowClosesAt);
  const left = timeLeft(closes, now);
  const open = order.state === "paid" && left.total > 0;

  useEffect(() => {
    if (!open && order.state === "paid") {
      void router.invalidate();
    }
  }, [open, order.state, router]);

  const { error, onSubmit, pending } = useFormSubmit(async () => {
    const failure = (await onCancel?.()) ?? null;
    await router.invalidate();

    return failure;
  });

  if (order.state !== "paid" && order.state !== "confirmed") {
    return null;
  }

  if (!open) {
    return (
      <p className="eyebrow border-hairline bg-surface-subtle text-ink-secondary flex items-center gap-3 border px-4 py-3.5">
        <LockSimpleIcon aria-hidden="true" className="size-4" />
        Order locked · being prepared for dispatch
      </p>
    );
  }

  const ratio = Math.max(0, Math.min(1, left.total / WINDOW_MS));

  return (
    <div className="border-hairline bg-surface-elevated flex flex-col gap-4 border p-5 sm:flex-row sm:items-center">
      <div className="flex flex-1 items-center gap-4">
        <svg
          aria-hidden="true"
          className="size-12 shrink-0 -rotate-90"
          viewBox="0 0 40 40"
        >
          <circle
            className="stroke-hairline"
            cx="20"
            cy="20"
            fill="none"
            r="17"
            strokeWidth="2.5"
          />
          <circle
            className="countdown-arc stroke-accent"
            cx="20"
            cy="20"
            fill="none"
            pathLength={100}
            r="17"
            strokeDasharray={100}
            strokeDashoffset={100 * (1 - ratio)}
            strokeWidth="2.5"
          />
        </svg>
        <div className="flex flex-col gap-1">
          <p className="eyebrow text-ink">
            Cancellation Window ·{" "}
            <span className="meta-mono text-accent font-medium" role="timer">
              {pad2(left.hours)}:{pad2(left.minutes)}:{pad2(left.seconds)}
            </span>
          </p>
          <p className="text-ink-secondary text-sm">
            Within the first hour you can cancel for a full refund before Staff
            pack your Order.
          </p>
        </div>
      </div>

      {onCancel === undefined ? (
        <p className="text-ink-muted text-xs sm:max-w-44">
          Use the private link in your Order confirmation email to cancel.
        </p>
      ) : (
        <form className="flex flex-col gap-2" onSubmit={onSubmit}>
          <button
            className="btn-secondary btn-sm"
            disabled={pending}
            type="submit"
          >
            {pending ? "Cancelling…" : "Cancel Order"}
          </button>
          {error === null ? null : (
            <output className="text-accent text-xs font-medium">{error}</output>
          )}
        </form>
      )}
    </div>
  );
}
