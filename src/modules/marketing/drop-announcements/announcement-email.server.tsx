import type { BasePayload } from "payload";
import { render, toPlainText } from "react-email";
import { z } from "zod";

import { formatTime } from "@/emails/_components/time";
import DropAnnouncement from "@/emails/drop-announcement";
import { emailImageUrl } from "@/lib/image-url";
import { asVisitor } from "@/lib/visitor.access";
import { BASE_CURRENCY } from "@/modules/ecommerce/pricing/currencies";
import { siteName } from "@/modules/system/site/site.server";

import type { AnnouncedDrop } from "./drop-announcements.d1";

/** How many of a Drop's Pieces the email previews. */
const PIECES_SHOWN = 4;

/** Resend replaces this with each reader's own link. */
export const UNSUBSCRIBE_PLACEHOLDER = "{{{RESEND_UNSUBSCRIBE_URL}}}";

// Payload also types a photo as a bare ID, and a Price as optional
const shownPiece = z.object({
  title: z.string(),
  slug: z.string(),
  price: z.number(),
  photos: z.tuple([z.object({ url: z.string() })], z.unknown()),
});

/** Scheduled Pieces with a photo and a Price, as a visitor may see them. */
async function previewPieces(
  payload: BasePayload,
  dropId: string,
  siteUrl: string
) {
  const { docs } = await payload.find({
    collection: "pieces",
    where: {
      and: [
        { drop: { equals: dropId } },
        { state: { equals: "scheduled" } },
        { photos: { exists: true } },
        { price: { exists: true } },
      ],
    },
    select: { title: true, slug: true, price: true, photos: true },
    sort: ["createdAt", "id"],
    depth: 1,
    limit: PIECES_SHOWN,
    ...asVisitor,
  });

  return docs.flatMap((doc) => {
    const piece = shownPiece.safeParse(doc);

    return piece.success
      ? [
          {
            title: piece.data.title,
            url: `${siteUrl}/pieces/${piece.data.slug}`,
            photoUrl: emailImageUrl(piece.data.photos[0].url, siteUrl),
            price: { amount: piece.data.price, currency: BASE_CURRENCY },
          },
        ]
      : [];
  });
}

/** A Drop's announcement as it is now. */
export async function renderAnnouncement(
  payload: BasePayload,
  drop: AnnouncedDrop,
  { siteUrl, unsubscribeUrl }: { siteUrl: string; unsubscribeUrl: string }
) {
  const [name, pieces] = await Promise.all([
    siteName(payload),
    previewPieces(payload, drop.id, siteUrl),
  ]);

  const html = await render(
    <DropAnnouncement
      description={drop.description === "" ? null : drop.description}
      dropLimit={drop.dropLimit}
      dropName={drop.name}
      dropUrl={`${siteUrl}/drops/${drop.slug}`}
      imprintUrl={`${siteUrl}/legal/imprint`}
      pieces={pieces}
      releaseAt={drop.releaseAt}
      siteName={name}
      unsubscribeUrl={unsubscribeUrl}
    />
  );

  return {
    subject: `${drop.name} is released on ${formatTime(drop.releaseAt)}`,
    html,
    text: toPlainText(html),
  };
}
