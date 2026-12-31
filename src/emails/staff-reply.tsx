import { Text } from "react-email";

import type { EmailProps } from "@/modules/system/notifications/email-message";

import { Action } from "./_components/action";
import { EmailLayout, Paragraph } from "./_components/layout";

/** Sent when Staff answered in a Conversation whose visitor had left. */
export default function StaffReply({
  messages,
  needsAccount,
  siteName,
  staffName,
  url,
}: EmailProps<"staff-reply">) {
  return (
    <EmailLayout
      heading={`${staffName} replied to you`}
      preview={messages[0]?.text ?? "You have a reply"}
      siteName={siteName}
    >
      {messages.map(({ id, text }) => (
        <Text className="my-4 text-base leading-6 whitespace-pre-line" key={id}>
          {text}
        </Text>
      ))}
      <Action href={url}>Continue the chat</Action>
      <Paragraph>
        {needsAccount
          ? "The link asks you to sign in."
          : "Anyone with this link can read the Conversation, so keep it to yourself."}{" "}
        Replies to this email don&apos;t reach the chat.
      </Paragraph>
    </EmailLayout>
  );
}

StaffReply.PreviewProps = {
  siteName: "Zeitless",
  staffName: "Jie",
  messages: [{ id: "1", text: "Hi! The jacket is 58 cm wide, measured flat." }],
  url: "https://zeitless.com/chat/token",
  needsAccount: false,
} satisfies EmailProps<"staff-reply">;
