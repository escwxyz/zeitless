import { Column, Img, Link, Row, Section, Text } from "react-email";

import type { Money } from "@/modules/system/notifications/email-message";

import { formatMoney } from "./money";

export interface EmailPiece {
  title: string;
  url: string;
  /** Absolute, and a JPEG or PNG: some email clients show neither WebP nor AVIF. */
  photoUrl: string;
  price: Money;
}

function PieceCell({ title, url, photoUrl, price }: EmailPiece) {
  return (
    <Link className="text-foreground no-underline" href={url}>
      <Img alt="" className="block w-full" src={photoUrl} width="238" />
      <Text className="mt-3 mb-0 text-sm leading-5 font-semibold">{title}</Text>
      <Text className="text-muted-foreground m-0 text-sm leading-5">
        {formatMoney(price)}
      </Text>
    </Link>
  );
}

/** Pieces two to a row, in a table, which every email client lays out alike. */
export function PieceGrid({ pieces }: { pieces: EmailPiece[] }) {
  const rows = pieces.flatMap((piece, index) =>
    index % 2 === 0 ? [{ left: piece, right: pieces[index + 1] }] : []
  );

  return (
    <Section className="my-6">
      {rows.map(({ left, right }) => (
        <Row key={left.url}>
          <Column className="w-1/2 pr-2 pb-6 align-top">
            <PieceCell {...left} />
          </Column>
          <Column className="w-1/2 pb-6 pl-2 align-top">
            {right === undefined ? null : <PieceCell {...right} />}
          </Column>
        </Row>
      ))}
    </Section>
  );
}
