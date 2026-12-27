import { Action } from "./_components/action";
import { EmailLayout, Paragraph } from "./_components/layout";
import { MarketingFooter } from "./_components/marketing-footer";
import type { MarketingLinks } from "./_components/marketing-footer";
import { PieceGrid } from "./_components/piece-grid";
import type { EmailPiece } from "./_components/piece-grid";
import { formatTime } from "./_components/time";

export interface DropAnnouncementProps extends MarketingLinks {
  siteName: string;
  dropName: string;
  dropUrl: string;
  releaseAt: string;
  description: string | null;
  /** The most Pieces one Customer may buy, if the Drop has a Drop Limit. */
  dropLimit: number | null;
  /** A few of its Pieces, as a preview. */
  pieces: EmailPiece[];
}

/** Sent to everyone signed up for the shop's news, before a Drop is released. */
export default function DropAnnouncement({
  siteName,
  dropName,
  dropUrl,
  releaseAt,
  description,
  dropLimit,
  pieces,
  unsubscribeUrl,
  imprintUrl,
}: DropAnnouncementProps) {
  const releaseTime = formatTime(releaseAt);

  return (
    <EmailLayout
      footer={
        <MarketingFooter
          imprintUrl={imprintUrl}
          unsubscribeUrl={unsubscribeUrl}
        />
      }
      heading={dropName}
      preview={`Released ${releaseTime}`}
      siteName={siteName}
    >
      <Paragraph>
        Our next Drop is released on <strong>{releaseTime}</strong>.
      </Paragraph>
      {description === null ? null : <Paragraph>{description}</Paragraph>}
      {pieces.length === 0 ? null : <PieceGrid pieces={pieces} />}
      <Paragraph>
        Every Piece is one of one: whoever checks out first gets it.
        {dropLimit === null
          ? null
          : ` You can buy up to ${dropLimit} from this Drop.`}
      </Paragraph>
      <Action href={dropUrl}>Preview the Drop</Action>
    </EmailLayout>
  );
}

DropAnnouncement.PreviewProps = {
  siteName: "Zeitless",
  dropName: "Spring Drop",
  dropUrl: "https://zeitless.com/drops/spring-drop",
  releaseAt: "2027-03-05T18:00:00.000Z",
  description:
    "Technical shells and worn-in denim, sourced over the winter and measured flat.",
  dropLimit: 2,
  pieces: [
    {
      title: "Arc'teryx Beta LT",
      url: "https://zeitless.com/pieces/arcteryx-beta-lt",
      photoUrl: "https://placehold.co/476x595/e8e8e3/7c7c67.png",
      price: { amount: 24_000, currency: "EUR" },
    },
    {
      title: "Levi's 501, 1994",
      url: "https://zeitless.com/pieces/levis-501-1994",
      photoUrl: "https://placehold.co/476x595/e8e8e3/7c7c67.png",
      price: { amount: 9500, currency: "EUR" },
    },
  ],
  unsubscribeUrl: "{{{RESEND_UNSUBSCRIBE_URL}}}",
  imprintUrl: "https://zeitless.com/legal/imprint",
} satisfies DropAnnouncementProps;
