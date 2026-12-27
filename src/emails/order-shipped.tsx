import type { EmailProps } from "@/modules/system/notifications/email-message";

import { Action } from "./_components/action";
import { EmailLayout, Paragraph } from "./_components/layout";
import { WithdrawalNotice } from "./_components/withdrawal-notice";

/**
 * Sent for each Shipment when Staff enter its carrier and tracking number, and again if they
 * correct them.
 */
export default function OrderShipped({
  orderNumber,
  pieces,
  moreToFollow,
  carrier,
  trackingNumber,
  trackingUrl,
  siteName,
}: EmailProps<"order-shipped">) {
  return (
    <EmailLayout
      siteName={siteName}
      heading={`Order ${orderNumber} has shipped`}
      preview={`On its way with ${carrier}`}
    >
      <Paragraph>
        On its way with {carrier}: {pieces.join(", ")}. Tracking number:{" "}
        {trackingNumber}.
      </Paragraph>
      {moreToFollow ? (
        <Paragraph>
          The rest of your order will follow in another shipment. We&apos;ll
          email you its tracking number once it leaves.
        </Paragraph>
      ) : null}
      {trackingUrl === null ? null : (
        <Action href={trackingUrl}>Track your parcel</Action>
      )}
      <WithdrawalNotice />
    </EmailLayout>
  );
}

OrderShipped.PreviewProps = {
  siteName: "Zeitless",
  orderNumber: "Z270301-ABCDE",
  pieces: ["Arc'teryx Beta LT"],
  moreToFollow: false,
  carrier: "DHL",
  trackingNumber: "00340434",
  trackingUrl:
    "https://www.dhl.de/en/privatkunden/pakete-empfangen/verfolgen.html?piececode=00340434",
} satisfies EmailProps<"order-shipped">;
