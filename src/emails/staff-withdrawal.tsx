import type { EmailProps } from "@/modules/system/notifications/email-message";

import { Action } from "./_components/action";
import { EmailLayout, Paragraph } from "./_components/layout";
import { WithdrawalStatement } from "./_components/withdrawal-statement";

/** Sent to Staff when a Customer withdraws on the website. */
export default function StaffWithdrawal({
  customerName,
  orderNumber,
  pieces,
  receivedAt,
  sent,
  siteName,
  url,
}: EmailProps<"staff-withdrawal">) {
  return (
    <EmailLayout
      siteName={siteName}
      heading={`Withdrawal from order ${orderNumber}`}
      preview={`${customerName} withdrew from ${pieces.join(", ")}`}
    >
      <Paragraph>
        A Customer withdrew on the website. They already have the confirmation.
      </Paragraph>
      <WithdrawalStatement
        customerName={customerName}
        orderNumber={orderNumber}
        pieces={pieces}
        receivedAt={receivedAt}
      />
      <Paragraph>
        {sent
          ? "Once the Pieces are back, enter when they arrived, and the shop sends the refund. It is due 14 days after the withdrawal, or later if you are still waiting for the Pieces or proof that they were sent."
          : "This Order hasn't left completely. Stop what hasn't been sent. If nothing was sent and the Customer wants none of it, cancel the Order, which refunds it in full."}
      </Paragraph>
      <Action href={url}>Open the Withdrawal</Action>
    </EmailLayout>
  );
}

StaffWithdrawal.PreviewProps = {
  siteName: "Zeitless",
  orderNumber: "Z270301-FGHJK",
  customerName: "Alex Example",
  pieces: ["Stone Island Overshirt"],
  receivedAt: "2027-03-09T18:24:00.000Z",
  sent: true,
  url: "https://zeitless.com/admin/collections/withdrawals/preview",
} satisfies EmailProps<"staff-withdrawal">;
