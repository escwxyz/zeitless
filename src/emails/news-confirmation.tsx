import { CONFIRMATION_DAYS } from "@/modules/marketing/subscribers/confirmation";
import type { EmailProps } from "@/modules/system/notifications/email-message";

import { Action } from "./_components/action";
import { EmailLayout, Paragraph } from "./_components/layout";

/**
 * Sent when an address is signed up for the shop's news. It can't advertise anything: until the
 * reader confirms, they haven't agreed to that.
 */
export default function NewsConfirmation({
  url,
  siteName,
}: EmailProps<"news-confirmation">) {
  return (
    <EmailLayout
      siteName={siteName}
      heading="Confirm your sign-up"
      preview="One more step"
    >
      <Paragraph>
        Someone signed this address up for {siteName}&apos;s Newsletter and Drop
        Announcements. If that was you, confirm it within {CONFIRMATION_DAYS}{" "}
        days.
      </Paragraph>
      <Action href={url}>Confirm sign-up</Action>
      <Paragraph>
        If it wasn&apos;t you, ignore this email and you won&apos;t get any news
        from us.
      </Paragraph>
    </EmailLayout>
  );
}

NewsConfirmation.PreviewProps = {
  siteName: "Zeitless",
  url: "https://zeitless.com/news/confirm/token",
} satisfies EmailProps<"news-confirmation">;
