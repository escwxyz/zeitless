import { Text } from "react-email";

/** The statutory right of withdrawal, in every email about a purchase that can still be returned. */
export function WithdrawalNotice() {
  return (
    <Text className="my-4 text-sm leading-5">
      You may withdraw from this purchase within 14 days of receiving its last
      Piece, with “Withdraw from contract” on your order&apos;s page or at the
      bottom of our website. You pay the return postage, and we may deduct any
      loss in value caused by handling the Pieces beyond what is needed to check
      them.
    </Text>
  );
}
