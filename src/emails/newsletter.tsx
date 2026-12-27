import { Heading, Img, Link, Section, Text } from "react-email";

import { Action } from "./_components/action";
import { EmailLayout, Paragraph } from "./_components/layout";
import { MarketingFooter } from "./_components/marketing-footer";
import type { MarketingLinks } from "./_components/marketing-footer";
import { PieceGrid } from "./_components/piece-grid";
import type { EmailPiece } from "./_components/piece-grid";

interface EmailArticle {
  title: string;
  excerpt: string;
  url: string;
  /** Absolute, and a JPEG or PNG, like a Piece's photo. */
  coverUrl: string;
}

export interface NewsletterProps extends MarketingLinks {
  siteName: string;
  heading: string;
  /** The line inboxes show after the subject. */
  preview: string;
  /** The opening text, one entry per paragraph. */
  intro: string[];
  /** Left out when empty, like the Articles. */
  pieces: EmailPiece[];
  articles: EmailArticle[];
  shopUrl: string;
}

function SectionHeading({ children }: { children: string }) {
  return (
    <Heading as="h2" className="mt-8 mb-4 text-lg font-semibold">
      {children}
    </Heading>
  );
}

function ArticleTeaser({ title, excerpt, url, coverUrl }: EmailArticle) {
  return (
    <Section className="mb-6">
      <Link className="text-foreground no-underline" href={url}>
        <Img alt="" className="block w-full" src={coverUrl} width="512" />
        <Text className="mt-3 mb-0 text-base leading-6 font-semibold">
          {title}
        </Text>
        <Text className="text-muted-foreground m-0 text-sm leading-5">
          {excerpt}
        </Text>
      </Link>
    </Section>
  );
}

/** The shop's news: a note from Staff, then selected Pieces and Articles. */
export default function Newsletter({
  siteName,
  heading,
  preview,
  intro,
  pieces,
  articles,
  shopUrl,
  unsubscribeUrl,
  imprintUrl,
}: NewsletterProps) {
  return (
    <EmailLayout
      footer={
        <MarketingFooter
          imprintUrl={imprintUrl}
          unsubscribeUrl={unsubscribeUrl}
        />
      }
      heading={heading}
      preview={preview}
      siteName={siteName}
    >
      {intro.map((paragraph) => (
        <Paragraph key={paragraph}>{paragraph}</Paragraph>
      ))}
      {pieces.length === 0 ? null : (
        <>
          <SectionHeading>Selected Pieces</SectionHeading>
          <PieceGrid pieces={pieces} />
        </>
      )}
      {articles.length === 0 ? null : (
        <>
          <SectionHeading>From the Journal</SectionHeading>
          {articles.map((article) => (
            <ArticleTeaser key={article.url} {...article} />
          ))}
        </>
      )}
      <Action href={shopUrl}>Visit the shop</Action>
    </EmailLayout>
  );
}

Newsletter.PreviewProps = {
  siteName: "Zeitless",
  heading: "New on the rail this month",
  preview: "Three outerwear finds, and how to measure a jacket flat",
  intro: [
    "We spent February going through a private outerwear collection. These are the Pieces we kept.",
    "Each one is measured flat in centimetres, with every flaw photographed.",
  ],
  pieces: [
    {
      title: "Arc'teryx Beta LT",
      url: "https://zeitless.com/pieces/arcteryx-beta-lt",
      photoUrl: "https://placehold.co/476x595/e8e8e3/7c7c67.png",
      price: { amount: 24_000, currency: "EUR" },
    },
    {
      title: "Stone Island Ghost Overshirt",
      url: "https://zeitless.com/pieces/stone-island-ghost-overshirt",
      photoUrl: "https://placehold.co/476x595/e8e8e3/7c7c67.png",
      price: { amount: 18_500, currency: "EUR" },
    },
    {
      title: "Carhartt Detroit Jacket",
      url: "https://zeitless.com/pieces/carhartt-detroit-jacket",
      photoUrl: "https://placehold.co/476x595/e8e8e3/7c7c67.png",
      price: { amount: 14_000, currency: "EUR" },
    },
  ],
  articles: [
    {
      title: "How to measure a jacket flat",
      excerpt: "Four measurements tell you more than the label does.",
      url: "https://zeitless.com/journal/measure-a-jacket",
      coverUrl: "https://placehold.co/1024x683/e8e8e3/7c7c67.png",
    },
  ],
  shopUrl: "https://zeitless.com",
  unsubscribeUrl: "{{{RESEND_UNSUBSCRIBE_URL}}}",
  imprintUrl: "https://zeitless.com/legal/imprint",
} satisfies NewsletterProps;
