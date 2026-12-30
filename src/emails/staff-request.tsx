import type { EmailProps } from "@/modules/system/notifications/email-message";

import { Action } from "./_components/action";
import { EmailLayout, Paragraph } from "./_components/layout";

/** Sent to Staff once for each wait, when nobody has the inbox open. */
export default function StaffRequest({
  siteName,
  url,
}: EmailProps<"staff-request">) {
  return (
    <EmailLayout
      heading="Someone is waiting in the chat"
      preview="Nobody has the inbox open"
      siteName={siteName}
    >
      <Paragraph>
        A visitor is waiting for a person to answer, and nobody has the inbox
        open.
      </Paragraph>
      <Action href={url}>Open the Conversation</Action>
    </EmailLayout>
  );
}

StaffRequest.PreviewProps = {
  siteName: "Zeitless",
  url: "https://zeitless.com/admin/inbox?conversation=1",
} satisfies EmailProps<"staff-request">;
