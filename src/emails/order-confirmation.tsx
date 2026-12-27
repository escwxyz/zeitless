import type { EmailProps } from "@/modules/system/notifications/email-message";

import { Action } from "./_components/action";
import { EmailLayout, Paragraph } from "./_components/layout";
import { OrderSummary } from "./_components/order-summary";
import { WithdrawalNotice } from "./_components/withdrawal-notice";

// `timeZoneName` can't be combined with `dateStyle`, so the zone is written out
const formatTime = (iso: string) =>
  `${new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(iso))} UTC`;

/** Sent once payment succeeds. The only place the Order's private link is sent. */
export default function OrderConfirmation({
  order,
  cancellationWindowClosesAt,
  dutiesOnDelivery,
  siteName,
}: EmailProps<"order-confirmation">) {
  return (
    <EmailLayout
      siteName={siteName}
      heading="Thank you for your order"
      preview={`Order ${order.orderNumber} is paid`}
    >
      <Paragraph>Order {order.orderNumber} is paid.</Paragraph>
      <OrderSummary order={order} />
      <Paragraph>
        You can cancel it yourself for a full refund until{" "}
        {formatTime(cancellationWindowClosesAt)}. After that we start packing
        it.
      </Paragraph>
      <Action href={order.link}>View your order</Action>
      {dutiesOnDelivery ? (
        <Paragraph>
          Your parcel ships from outside your country&apos;s customs area.
          Import duties and taxes are paid on delivery.
        </Paragraph>
      ) : null}
      <WithdrawalNotice />
    </EmailLayout>
  );
}

OrderConfirmation.PreviewProps = {
  siteName: "Zeitless",
  order: {
    orderNumber: "Z270301-FGHJK",
    link: "https://zeitless.com/orders/token",
    lines: [
      {
        title: "Arc'teryx Gore-Tex Shell",
        price: { amount: 9200, currency: "USD" },
      },
    ],
    shipping: { amount: 3800, currency: "USD" },
    total: { amount: 13_000, currency: "USD" },
  },
  cancellationWindowClosesAt: "2027-03-01T11:00:00.000Z",
  dutiesOnDelivery: true,
} satisfies EmailProps<"order-confirmation">;
