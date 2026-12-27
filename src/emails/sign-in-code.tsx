import { Section, Text } from "react-email";

import { EMAIL_CODE_MINUTES } from "@/modules/system/auth/email-code";
import type { EmailProps } from "@/modules/system/notifications/email-message";

import { EmailLayout, Paragraph } from "./_components/layout";

/** Sent when a Customer signs in with their email address. */
export default function SignInCode({
  code,
  siteName,
}: EmailProps<"sign-in-code">) {
  return (
    <EmailLayout
      siteName={siteName}
      heading="Your sign-in code"
      preview={`Your code is ${code}`}
    >
      <Paragraph>
        Enter this code where you were signing in. It works for{" "}
        {EMAIL_CODE_MINUTES} minutes.
      </Paragraph>
      <Section className="my-6">
        <Text className="m-0 font-mono text-3xl font-semibold tracking-widest">
          {code}
        </Text>
      </Section>
      <Paragraph>
        If you weren&apos;t signing in to {siteName}, ignore this email and
        don&apos;t share the code with anyone.
      </Paragraph>
    </EmailLayout>
  );
}

SignInCode.PreviewProps = {
  siteName: "Zeitless",
  code: "482913",
} satisfies EmailProps<"sign-in-code">;
