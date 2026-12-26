import { CheckIcon, CopyIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { LocalTime } from "@/components/shop/local-time";
import { useServerNow } from "@/hooks/use-now";
import { cn } from "@/lib/utils";
import type { OrderView } from "@/modules/ecommerce/orders/order-view.server";
import { formatMoney } from "@/modules/ecommerce/pricing/money";

import { CancellationWindow } from "./cancellation-window";
import { RouteLine } from "./route-line";

const DAY_MS = 24 * 60 * 60 * 1000;
const WITHDRAWAL_DAYS = 14;

function TrackingNumber({
  number,
  url,
}: {
  number: string;
  url: string | null;
}) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(number);
    setCopied(true);
  };

  return (
    <span className="flex items-center gap-2">
      {url === null ? (
        <span className="meta-mono text-ink text-sm">{number}</span>
      ) : (
        <a
          className="link-editorial meta-mono text-ink text-sm"
          href={url}
          rel="noreferrer"
          target="_blank"
        >
          {number}
        </a>
      )}
      <button
        aria-label={
          copied ? "Copied tracking number" : `Copy tracking number ${number}`
        }
        className="text-ink-muted hover:text-ink inline-flex size-10 items-center justify-center transition-colors sm:size-8"
        onClick={() => {
          copy().catch(() => {
            setCopied(false);
          });
        }}
        type="button"
      >
        {copied ? (
          <CheckIcon
            aria-hidden="true"
            className="text-status-ok size-3.5"
            weight="bold"
          />
        ) : (
          <CopyIcon aria-hidden="true" className="size-3.5" />
        )}
      </button>
    </span>
  );
}

function Shipments({ order }: { order: OrderView }) {
  if (order.shipments.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby={`shipments-${order.orderNumber}`}
      className="flex flex-col gap-3"
    >
      <h3
        className="eyebrow text-ink-muted"
        id={`shipments-${order.orderNumber}`}
      >
        {order.shipments.length === 1 ? "Shipment" : "Shipments"}
      </h3>
      <ol className="flex flex-col gap-3">
        {order.shipments.map((shipment, index) => (
          <li
            className="border-hairline bg-surface-elevated flex flex-col gap-3 border p-5"
            key={shipment.id}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="eyebrow text-ink flex items-center gap-3">
                <span className="meta-mono text-ink-muted">
                  {String(index + 1).padStart(2, "0")} /{" "}
                  {String(order.shipments.length).padStart(2, "0")}
                </span>
                {shipment.carrier}
              </span>
              <span
                className={cn(
                  "eyebrow border px-2.5 py-1",
                  shipment.deliveredAt === null
                    ? "border-hairline text-ink-secondary"
                    : "border-ink bg-ink text-surface-elevated"
                )}
              >
                {shipment.deliveredAt === null ? "In Transit" : "Delivered"}
              </span>
            </div>
            <TrackingNumber
              number={shipment.trackingNumber}
              url={shipment.trackingUrl}
            />
            <p className="text-ink-secondary text-sm">
              {shipment.pieces.join(" · ")}
            </p>
            <p className="meta-mono text-ink-muted">
              Sent <LocalTime iso={shipment.sentAt} />
              {shipment.deliveredAt === null ? null : (
                <>
                  {" "}
                  · Delivered <LocalTime iso={shipment.deliveredAt} />
                </>
              )}
            </p>
          </li>
        ))}
        {order.piecesToSend === 0 || order.state === "cancelled" ? null : (
          <li className="border-hairline-strong text-ink-secondary border border-dashed p-4 text-xs">
            {order.piecesToSend === 1
              ? "1 more Piece will follow in a separate Shipment."
              : `${order.piecesToSend} more Pieces will follow in separate Shipments.`}
          </li>
        )}
      </ol>
    </section>
  );
}

function Withdrawal({ order, readAt }: { order: OrderView; readAt: string }) {
  const now = useServerNow(readAt, 60_000);

  const delivered = Math.max(
    0,
    ...order.shipments.map(({ deliveredAt }) =>
      deliveredAt === null ? 0 : Date.parse(deliveredAt)
    )
  );

  if (order.state !== "delivered" || delivered === 0) {
    return null;
  }

  const daysLeft = Math.max(
    0,
    WITHDRAWAL_DAYS - Math.floor((now - delivered) / DAY_MS)
  );

  return (
    <aside className="border-hairline bg-surface-subtle flex flex-col gap-2 border p-5">
      <p className="eyebrow text-ink">
        Withdrawal ·{" "}
        {daysLeft === 0
          ? "Window closed"
          : `${daysLeft} ${daysLeft === 1 ? "day" : "days"} remaining`}
      </p>
      <p className="text-ink-secondary text-sm leading-relaxed text-pretty">
        You may exercise your statutory Withdrawal within {WITHDRAWAL_DAYS} days
        of your last Shipment arriving by emailing us. Return postage is paid by
        the Customer, and any loss in value is deducted.
      </p>
    </aside>
  );
}

function Receipt({ order }: { order: OrderView }) {
  return (
    <section className="border-hairline bg-surface-elevated flex flex-col gap-5 border p-6">
      <header className="border-hairline flex items-baseline justify-between gap-4 border-b pb-3.5">
        <h3 className="eyebrow text-ink">Receipt</h3>
        <span className="meta-mono text-ink-muted">
          Paid <LocalTime iso={order.paidAt} />
        </span>
      </header>
      <ul className="flex flex-col gap-3 text-sm">
        {order.lines.map((line) => (
          <li
            className="flex items-baseline justify-between gap-4"
            key={line.title}
          >
            {line.slug === null ? (
              <span className="text-ink">{line.title}</span>
            ) : (
              <Link
                className="link-editorial text-ink"
                params={{ slug: line.slug }}
                to="/pieces/$slug"
              >
                {line.title}
              </Link>
            )}
            <span className="meta-mono text-ink shrink-0">
              {formatMoney(line.price)}
            </span>
          </li>
        ))}
        <li className="text-ink-secondary flex items-baseline justify-between gap-4">
          <span>Shipping</span>
          <span className="meta-mono">{formatMoney(order.shipping)}</span>
        </li>
      </ul>
      <p className="border-hairline flex items-baseline justify-between gap-4 border-t pt-4">
        <span className="eyebrow text-ink">Total</span>
        <span className="meta-mono text-ink text-xl font-medium">
          {formatMoney(order.total)}
        </span>
      </p>
      <p className="text-ink-muted text-xs">
        Margin Scheme (<span lang="de">Differenzbesteuerung</span>): VAT is not
        itemized separately.
      </p>
    </section>
  );
}

export function OrderDispatch({
  order,
  readAt,
  onCancel,
}: {
  order: OrderView;
  readAt: string;
  onCancel?: () => Promise<string | null>;
}) {
  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="flex flex-col gap-7 lg:col-span-7">
        <div className="border-hairline bg-surface-elevated border px-5 py-6 sm:px-8">
          <RouteLine order={order} />
        </div>
        {order.state === "cancelled" ? (
          <p className="text-ink-secondary text-sm leading-relaxed">
            This Order was cancelled before dispatch. A full refund is issued to
            your original payment method; your bank may take a few business days
            to reflect it.
          </p>
        ) : (
          <CancellationWindow
            onCancel={onCancel}
            order={order}
            readAt={readAt}
          />
        )}
        <Shipments order={order} />
        <Withdrawal order={order} readAt={readAt} />
      </div>
      <div className="lg:col-span-5">
        <Receipt order={order} />
      </div>
    </div>
  );
}
