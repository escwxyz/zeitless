import type { EmailProps } from "@/modules/system/notifications/email-message";

import { EmailLayout, Paragraph } from "./_components/layout";
import { formatMoney } from "./_components/money";
import { OrderSummary } from "./_components/order-summary";

/** Sent when the Customer or Staff cancel an Order. */
export default function OrderCancelled({
  order,
  refund,
  siteName,
}: EmailProps<"order-cancelled">) {
  return (
    <EmailLayout
      siteName={siteName}
      heading={`Order ${order.orderNumber} is cancelled`}
      preview={`We are refunding ${formatMoney(refund)}`}
    >
      <Paragraph>Your order is cancelled.</Paragraph>
      <OrderSummary order={order} />
      <Paragraph>
        We are refunding {formatMoney(refund)} to your original payment method.
      </Paragraph>
    </EmailLayout>
  );
}

OrderCancelled.PreviewProps = {
  siteName: "Zeitless",
  order: {
    orderNumber: "Z270301-FGHJK",
    lines: [
      {
        title: "Arc'teryx Gore-Tex Shell",
        price: { amount: 9200, currency: "EUR" },
      },
    ],
    shipping: { amount: 500, currency: "EUR" },
    total: { amount: 9700, currency: "EUR" },
  },
  refund: { amount: 9700, currency: "EUR" },
} satisfies EmailProps<"order-cancelled">;
