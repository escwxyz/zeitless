import { formatMoney } from "@/modules/ecommerce/pricing/money";

import type { ShippingRateView } from "./shipping-zones.server";

/** How soon an Order ships out, and what each Shipping Zone costs. */
export function ShippingRates({
  rates,
}: {
  rates: readonly ShippingRateView[];
}) {
  return (
    <div className="mt-5 flex flex-col gap-4">
      <p className="text-ink text-sm font-medium">
        Ships out in 1–3 business days.
      </p>
      {rates.length === 0 ? null : (
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">
            Shipping Rate per Order, by destination
          </caption>
          <thead>
            <tr className="border-hairline-strong eyebrow text-ink-muted border-b">
              <th className="py-2 pr-4 font-medium" scope="col">
                Destination
              </th>
              <th className="py-2 pr-4 font-medium" scope="col">
                Carrier
              </th>
              <th className="py-2 text-right font-medium" scope="col">
                Per Order
              </th>
            </tr>
          </thead>
          <tbody>
            {rates.map(({ id, zone, carrier, rate }) => (
              <tr className="border-hairline border-b last:border-b-0" key={id}>
                <th className="text-ink py-2.5 pr-4 font-normal" scope="row">
                  {zone}
                </th>
                <td className="text-ink-secondary py-2.5 pr-4">
                  {carrier ?? "—"}
                </td>
                <td className="meta-mono text-ink py-2.5 text-right text-sm whitespace-nowrap">
                  {formatMoney(rate)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
