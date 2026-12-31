import { Link } from "react-email";

import type { EmailProps } from "@/modules/system/notifications/email-message";

import { EmailLayout, Paragraph } from "./_components/layout";
import { WithdrawalStatement } from "./_components/withdrawal-statement";

/**
 * Sent as soon as a Customer withdraws on the website. The law asks for what they sent, with the
 * date and time. It confirms receipt only, so it doesn't promise a refund.
 */
export default function WithdrawalReceived({
  customerName,
  orderNumber,
  pieces,
  policyUrl,
  receivedAt,
  siteName,
}: EmailProps<"withdrawal-received">) {
  return (
    <EmailLayout
      siteName={siteName}
      heading="We received your withdrawal"
      preview={`Your withdrawal from order ${orderNumber}`}
    >
      <Paragraph>
        You told us that you withdraw from the contract for these Pieces. This
        email confirms that we received it. Keep it as your proof.
      </Paragraph>
      <WithdrawalStatement
        customerName={customerName}
        orderNumber={orderNumber}
        pieces={pieces}
        receivedAt={receivedAt}
      />
      <Paragraph>
        If you already have the Pieces, send them back within 14 days, and keep
        the proof of postage. You pay the return postage. The address and the
        terms are in our <Link href={policyUrl}>Right of Withdrawal</Link>.
      </Paragraph>
      <Paragraph>
        We look at your withdrawal next, and email you about the refund.
      </Paragraph>
    </EmailLayout>
  );
}

WithdrawalReceived.PreviewProps = {
  siteName: "Zeitless",
  orderNumber: "Z270301-FGHJK",
  customerName: "Alex Example",
  pieces: ["Stone Island Overshirt", "Margiela Tabi Boots"],
  receivedAt: "2027-03-09T18:24:00.000Z",
  policyUrl: "https://zeitless.com/legal/withdrawal-policy",
} satisfies EmailProps<"withdrawal-received">;
