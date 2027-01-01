import type { EmailProps } from "@/modules/system/notifications/email-message";

import { EmailLayout, Paragraph } from "./_components/layout";

/** Sent to a Customer's previous address once their Account has a new one. */
export default function EmailChanged({
  email,
  siteName,
}: EmailProps<"email-changed">) {
  return (
    <EmailLayout
      siteName={siteName}
      heading="Your email address was changed"
      preview={`Your account now uses ${email}`}
    >
      <Paragraph>
        Your {siteName} account now uses {email}. This address no longer signs
        you in to it.
      </Paragraph>
      <Paragraph>
        If this wasn&apos;t you, contact us right away so we can help you get
        your account back.
      </Paragraph>
    </EmailLayout>
  );
}

EmailChanged.PreviewProps = {
  siteName: "Zeitless",
  email: "new@example.com",
} satisfies EmailProps<"email-changed">;
