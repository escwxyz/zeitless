import type { EmailProps } from "@/modules/system/notifications/email-message";

import { Action } from "./_components/action";
import { EmailLayout, Paragraph } from "./_components/layout";

/** Sent once, when a Drop the reader asked to be reminded of is released. */
export default function DropReminder({
  dropName,
  dropUrl,
  siteName,
}: EmailProps<"drop-reminder">) {
  return (
    <EmailLayout
      siteName={siteName}
      heading={`${dropName} is live`}
      preview="It has just been released"
    >
      <Paragraph>{dropName} has just been released.</Paragraph>
      <Action href={dropUrl}>See the Drop</Action>
      <Paragraph>
        You get this email because you asked to be reminded of this Drop. We
        won&apos;t email you about it again.
      </Paragraph>
    </EmailLayout>
  );
}

DropReminder.PreviewProps = {
  siteName: "Zeitless",
  dropName: "Spring Drop",
  dropUrl: "https://zeitless.com/drops/spring-drop",
} satisfies EmailProps<"drop-reminder">;
