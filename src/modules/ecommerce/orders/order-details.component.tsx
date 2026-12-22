import { Link } from "@tanstack/react-router";

import { formatMoney } from "@/modules/ecommerce/pricing/money";

import type { OrderView } from "./order-view.server";

export function OrderDetails({ order }: { order: OrderView }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">
        Order {order.orderNumber}: {order.stateLabel}
      </h2>
      <ul className="flex flex-col divide-y text-sm">
        {order.lines.map((line) => (
          <li className="flex justify-between py-2" key={line.title}>
            {line.slug === null ? (
              line.title
            ) : (
              <Link params={{ slug: line.slug }} to="/pieces/$slug">
                {line.title}
              </Link>
            )}
            <span>{formatMoney(line.price)}</span>
          </li>
        ))}
        <li className="flex justify-between py-2">
          Shipping <span>{formatMoney(order.shipping)}</span>
        </li>
        <li className="flex justify-between py-2 font-medium">
          Total <span>{formatMoney(order.total)}</span>
        </li>
      </ul>
      {order.shipments.length === 0 ? null : (
        <div className="flex flex-col gap-3 text-sm">
          <h2 className="font-medium">
            {order.shipments.length === 1 ? "Shipment" : "Shipments"}
          </h2>
          <ul className="flex flex-col gap-3">
            {order.shipments.map((shipment) => (
              <li key={shipment.id} className="flex flex-col gap-1">
                <span>{shipment.pieces.join(", ")}</span>
                <span>
                  {shipment.carrier}:{" "}
                  {shipment.trackingUrl === null ? (
                    shipment.trackingNumber
                  ) : (
                    <a className="underline" href={shipment.trackingUrl}>
                      {shipment.trackingNumber}
                    </a>
                  )}
                  {shipment.deliveredAt === null ? null : " · Delivered"}
                </span>
              </li>
            ))}
          </ul>
          {order.piecesToSend === 0 ? null : (
            <p className="text-muted-foreground">
              {order.piecesToSend === 1
                ? "1 more Piece will follow in a later Shipment."
                : `${order.piecesToSend} more Pieces will follow in later Shipments.`}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
