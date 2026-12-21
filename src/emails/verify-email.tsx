import type { EmailProps } from "@/modules/system/notifications/email-message";

import { Action } from "./_components/action";
import { EmailLayout, Paragraph } from "./_components/layout";

/** Sent on sign-up. Verifying lets the Account show the Orders placed with this address. */
export default function VerifyEmail({ url }: EmailProps<"verify-email">) {
  return (
    <EmailLayout
      heading="Confirm your email address"
      preview="Confirm it to see your Orders in your Account"
    >
      <Paragraph>
        Confirm this is your email address, so your Account can show the Orders
        you placed with it.
      </Paragraph>
      <Action href={url}>Confirm email address</Action>
      <Paragraph>
        If you didn&apos;t create an Account, you can ignore this email.
      </Paragraph>
    </EmailLayout>
  );
}

VerifyEmail.PreviewProps = {
  url: "https://zeitless.com/api/auth/verify-email?token=preview",
} satisfies EmailProps<"verify-email">;
