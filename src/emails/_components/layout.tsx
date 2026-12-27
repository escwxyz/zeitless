import type { ReactNode } from "react";
import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Tailwind,
  Text,
} from "react-email";

import { emailTailwind } from "./theme";

/** The frame every shop email shares: a preview line, a heading, the body and a sign-off. */
export function EmailLayout({
  siteName,
  preview,
  heading,
  children,
  footer,
}: {
  siteName: string;
  preview: string;
  heading: string;
  children: ReactNode;
  /** Below the sign-off, such as a marketing email's unsubscribe link. */
  footer?: ReactNode;
}) {
  return (
    <Html lang="en">
      <Tailwind config={emailTailwind}>
        <Head />
        <Preview>{preview}</Preview>
        <Body className="bg-background text-foreground font-sans">
          <Container className="mx-auto max-w-140 px-6 py-10">
            <Text className="m-0 text-sm font-semibold tracking-widest uppercase">
              {siteName}
            </Text>
            <Heading className="mt-8 mb-4 text-2xl font-semibold">
              {heading}
            </Heading>
            {children}
            <Hr className="border-border my-8" />
            <Text className="text-muted-foreground m-0 text-xs">
              {siteName} · One-of-a-kind Pieces, shipped from Germany
            </Text>
            {footer}
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}

/** A paragraph of body copy. */
export function Paragraph({ children }: { children: ReactNode }) {
  return <Text className="my-4 text-base leading-6">{children}</Text>;
}
