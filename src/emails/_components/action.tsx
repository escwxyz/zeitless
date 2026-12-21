import { Link, Section } from "react-email";

/** The one thing the email asks the reader to do, as a link styled like a button. */
export function Action({ href, children }: { href: string; children: string }) {
  return (
    <Section className="my-6">
      <Link
        className="bg-primary text-primary-foreground inline-block rounded px-5 py-3 text-sm font-semibold no-underline"
        href={href}
      >
        {children}
      </Link>
    </Section>
  );
}
