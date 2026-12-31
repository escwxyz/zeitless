import type { OrderView } from "@/modules/ecommerce/orders/order-view.server";
import { WITHDRAWAL_DAYS } from "@/modules/ecommerce/orders/withdrawal-period";
import { formatMoney } from "@/modules/ecommerce/pricing/money";
import { countryName } from "@/modules/ecommerce/shipping/countries";
import { pagePath } from "@/modules/system/site/page-paths";

import { writtenDay, writtenTime } from "./written-date";

/** What a Customer withdrew from, and whether and until when they still can. */
function withdrawalFacts({
  cancellable,
  state,
  withdrawal: { endsAt, made, pieces, problem },
}: OrderView): string[] {
  const facts = made.map(
    ({ notifiedAt, pieces: titles, refunded }) =>
      `The Customer withdrew from ${titles.join(", ")} on ${writtenDay(notifiedAt)}; ${refunded ? "refunded" : "not refunded yet"}`
  );

  if (cancellable || state === "cancelled") {
    return facts;
  }

  if (problem !== null) {
    return [...facts, "It is too late to withdraw from it"];
  }

  return pieces.length === 0
    ? facts
    : [
        ...facts,
        `The Customer can still withdraw from ${pieces.map(({ title }) => title).join(", ")} on /account, until ${endsAt === null ? `${WITHDRAWAL_DAYS} days after the last delivery` : writtenDay(endsAt)}`,
      ];
}

/** What the Assistant needs to know of an Order. The address stays out, as the page shows it. */
export const orderFacts = (order: OrderView): string =>
  [
    `Order ${order.orderNumber}: ${order.stateLabel}, paid on ${writtenDay(order.paidAt)}, ${formatMoney(order.total)} in total, going to ${countryName(order.shippingAddress.country)}`,
    ...order.lines.map(
      ({ slug, title }) =>
        `- ${slug === null ? title : `[${title}](${pagePath("pieces", slug)})`}`
    ),
    order.cancellable
      ? `The Customer can cancel it themselves for a full refund until ${writtenTime(order.cancellationWindowClosesAt)}, only with the private link in its confirmation email`
      : "It can't be cancelled online any more",
    ...order.shipments.map(
      ({ carrier, deliveredAt, pieces, sentAt, trackingNumber }) =>
        `Sent on ${writtenDay(sentAt)} with ${carrier}, tracking number ${trackingNumber}: ${pieces.join(", ")}. ${
          deliveredAt === null
            ? "Not delivered yet"
            : `Delivered on ${writtenDay(deliveredAt)}`
        }`
    ),
    order.piecesToSend > 0 && order.state !== "cancelled"
      ? `Still to be sent: ${order.piecesToSend} of ${order.lines.length} Pieces`
      : null,
    ...withdrawalFacts(order),
  ]
    .filter((line) => line !== null)
    .join("\n");
