import type { EmailProps } from "@/modules/system/notifications/email-message";

import { EmailLayout, Paragraph } from "./_components/layout";
import { formatMoney } from "./_components/money";

/** Sent when Staff settle a Withdrawal: what came back and what is refunded. */
export default function WithdrawalRecorded({
  orderNumber,
  pieces,
  refund,
  deduction,
  siteName,
}: EmailProps<"withdrawal-recorded">) {
  return (
    <EmailLayout
      siteName={siteName}
      heading={`Your return for order ${orderNumber}`}
      preview={`We are refunding ${formatMoney(refund)}`}
    >
      <Paragraph>We have received: {pieces.join(", ")}.</Paragraph>
      <Paragraph>
        We are refunding {formatMoney(refund)} to your original payment method.
      </Paragraph>
      {deduction.amount > 0 ? (
        <Paragraph>
          This is after a deduction of {formatMoney(deduction)} for loss in
          value.
        </Paragraph>
      ) : null}
    </EmailLayout>
  );
}

WithdrawalRecorded.PreviewProps = {
  siteName: "Zeitless",
  orderNumber: "Z270301-FGHJK",
  pieces: ["Stone Island Overshirt", "Margiela Tabi Boots"],
  refund: { amount: 8500, currency: "EUR" },
  deduction: { amount: 1500, currency: "EUR" },
} satisfies EmailProps<"withdrawal-recorded">;
