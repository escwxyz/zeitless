import type { EmailProps } from "@/modules/system/notifications/email-message";

import { Action } from "./_components/action";
import { EmailLayout, Paragraph } from "./_components/layout";

/** Sent to Staff when an admin creates their account, or when they forgot their password. */
export default function StaffPassword({
  url,
  invited,
}: EmailProps<"staff-password">) {
  return (
    <EmailLayout
      heading={invited ? "You're invited to Zeitless" : "Reset your password"}
      preview="Choose your password for the admin panel"
    >
      <Paragraph>
        {invited
          ? "An admin created an account for you in the Zeitless admin panel. Choose your password to start using it."
          : "Someone asked to reset your password for the Zeitless admin panel."}
      </Paragraph>
      <Action href={url}>Choose a password</Action>
      <Paragraph>
        {invited
          ? "This link works once, for 24 hours. After that, use “Forgot password” on the sign-in page."
          : "This link works once, for an hour. If it wasn't you, ignore this email and your password stays the same."}
      </Paragraph>
    </EmailLayout>
  );
}

StaffPassword.PreviewProps = {
  url: "https://zeitless.com/admin/reset/preview",
  invited: true,
} satisfies EmailProps<"staff-password">;
