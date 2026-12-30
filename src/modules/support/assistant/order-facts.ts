import type { OrderView } from "@/modules/ecommerce/orders/order-view.server";
import { WITHDRAWAL_DAYS } from "@/modules/ecommerce/orders/withdrawal-period";
import { formatMoney } from "@/modules/ecommerce/pricing/money";
import { countryName } from "@/modules/ecommerce/shipping/countries";
import { pagePath } from "@/modules/system/site/page-paths";

const day = (date: string) => date.slice(0, 10);

/** What the Assistant needs to know of an Order. The address stays out, as the page shows it. */
export const orderFacts = (order: OrderView): string =>
  [
    `Order ${order.orderNumber}: ${order.stateLabel}, paid on ${day(order.paidAt)}, ${formatMoney(order.total)} in total, going to ${countryName(order.shippingAddress.country)}`,
    ...order.lines.map(
      ({ slug, title }) =>
        `- ${slug === null ? title : `[${title}](${pagePath("pieces", slug)})`}`
    ),
    order.cancellable
      ? `The Customer can cancel it themselves on /account until ${order.cancellationWindowClosesAt}`
      : "It can't be cancelled online any more",
    ...order.shipments.map(
      ({ carrier, deliveredAt, pieces, sentAt, trackingNumber }) =>
        `Sent on ${day(sentAt)} with ${carrier}, tracking number ${trackingNumber}: ${pieces.join(", ")}. ${
          deliveredAt === null
            ? "Not delivered yet"
            : `Delivered on ${day(deliveredAt)}; ${WITHDRAWAL_DAYS} days from the last delivery to withdraw`
        }`
    ),
    order.piecesToSend > 0 && order.state !== "cancelled"
      ? `Still to be sent: ${order.piecesToSend} of ${order.lines.length} Pieces`
      : null,
  ]
    .filter((line) => line !== null)
    .join("\n");
