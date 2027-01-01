import { Link } from "@tanstack/react-router";

import { AddressLines } from "@/components/shop/address/address-lines";
import { LocalTime } from "@/components/shop/local-time";
import type { OrderView } from "@/modules/ecommerce/orders/order-view.server";
import { formatMoney } from "@/modules/ecommerce/pricing/money";

export function Receipt({ order }: { order: OrderView }) {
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

/** Where the Order ships to and who it is invoiced to. */
export function OrderAddresses({ order }: { order: OrderView }) {
  return (
    <section className="border-hairline bg-surface-elevated grid gap-6 border p-6 sm:grid-cols-2">
      <div className="flex flex-col gap-3">
        <h3 className="eyebrow text-ink">Ships To</h3>
        <AddressLines address={order.shippingAddress} />
      </div>
      <div className="flex flex-col gap-3">
        <h3 className="eyebrow text-ink">Invoiced To</h3>
        {order.invoiceAddress === null ? (
          <p className="text-ink-secondary text-sm">Same as shipping</p>
        ) : (
          <AddressLines address={order.invoiceAddress} />
        )}
      </div>
    </section>
  );
}

/** The Order as the Customer first sees it, right after paying. */
export function OrderReceipt({ order }: { order: OrderView }) {
  return (
    <div className="flex w-full flex-col gap-4">
      <h2 className="meta-mono text-ink">Order {order.orderNumber}</h2>
      <Receipt order={order} />
      <OrderAddresses order={order} />
    </div>
  );
}
