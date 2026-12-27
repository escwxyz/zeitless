import { Link, Text } from "react-email";

/** What every marketing email needs besides its content, by law. */
export interface MarketingLinks {
  /** In a Resend Broadcast, `{{{RESEND_UNSUBSCRIBE_URL}}}`, which Resend fills in per reader. */
  unsubscribeUrl: string;
  imprintUrl: string;
}

/** Why the reader gets this email, and how to stop it. */
export function MarketingFooter({
  unsubscribeUrl,
  imprintUrl,
}: MarketingLinks) {
  return (
    <Text className="text-muted-foreground mt-3 mb-0 text-xs leading-5">
      You get this email because you signed up for our news.{" "}
      <Link className="text-foreground underline" href={unsubscribeUrl}>
        Unsubscribe
      </Link>{" "}
      ·{" "}
      <Link className="text-foreground underline" href={imprintUrl}>
        Imprint
      </Link>
    </Text>
  );
}
