import { Section, Text } from "react-email";

import { EMAIL_CODE_MINUTES } from "@/modules/system/auth/email-code";
import type { EmailProps } from "@/modules/system/notifications/email-message";

import { EmailLayout, Paragraph } from "./_components/layout";

/** Sent to the address a Customer wants to change their Account to. */
export default function EmailChangeCode({
  code,
  siteName,
}: EmailProps<"email-change-code">) {
  return (
    <EmailLayout
      siteName={siteName}
      heading="Confirm your new email address"
      preview={`Your code is ${code}`}
    >
      <Paragraph>
        Enter this code in your account to sign in with this address from now
        on. It works for {EMAIL_CODE_MINUTES} minutes.
      </Paragraph>
      <Section className="my-6">
        <Text className="m-0 font-mono text-3xl font-semibold tracking-widest">
          {code}
        </Text>
      </Section>
      <Paragraph>
        If you didn&apos;t ask for this, ignore this email and don&apos;t share
        the code with anyone.
      </Paragraph>
    </EmailLayout>
  );
}

EmailChangeCode.PreviewProps = {
  siteName: "Zeitless",
  code: "482913",
} satisfies EmailProps<"email-change-code">;
