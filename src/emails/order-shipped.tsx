import type { EmailProps } from "@/modules/system/notifications/email-message";

import { Action } from "./_components/action";
import { EmailLayout, Paragraph } from "./_components/layout";
import { WithdrawalNotice } from "./_components/withdrawal-notice";

/** Sent when Staff enter the carrier and tracking number, and again if they correct them. */
export default function OrderShipped({
  orderNumber,
  carrier,
  trackingNumber,
  trackingUrl,
}: EmailProps<"order-shipped">) {
  return (
    <EmailLayout
      heading={`Order ${orderNumber} has shipped`}
      preview={`On its way with ${carrier}`}
    >
      <Paragraph>
        Your order is on its way with {carrier}. Tracking number:{" "}
        {trackingNumber}.
      </Paragraph>
      {trackingUrl === null ? null : (
        <Action href={trackingUrl}>Track your parcel</Action>
      )}
      <WithdrawalNotice />
    </EmailLayout>
  );
}

OrderShipped.PreviewProps = {
  orderNumber: "Z270301-ABCDE",
  carrier: "DHL",
  trackingNumber: "00340434",
  trackingUrl:
    "https://www.dhl.de/en/privatkunden/pakete-empfangen/verfolgen.html?piececode=00340434",
} satisfies EmailProps<"order-shipped">;
