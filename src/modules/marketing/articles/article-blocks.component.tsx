import { Link } from "@tanstack/react-router";

import { ProtectedImage } from "@/components/shop/protected-image";
import { imageSrcSet, imageUrl } from "@/lib/image-url";
import { relationId } from "@/lib/relations";
import { cn } from "@/lib/utils";
import { PieceCard } from "@/modules/ecommerce/catalogue/piece-card.component";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";
import { formatMoney } from "@/modules/ecommerce/pricing/money";
import type {
  CalloutBlock,
  PhotoBlock,
  PieceMentionBlock,
  PiecesBlock,
} from "@/payload-types";

import type { ArticlePhoto, ArticleReferences } from "./article-content";

/** The Pieces of a block that Customers can see, in the order Staff put them. */
export function Pieces({
  block,
  pieces,
}: {
  block: PiecesBlock;
  pieces: ArticleReferences["pieces"];
}) {
  const shown = block.pieces.flatMap(
    (piece) => pieces[relationId(piece) ?? ""] ?? []
  );

  if (shown.length === 0) {
    return null;
  }

  const heading = block.heading ?? "";
  const few = shown.length < 3;

  return (
    <section
      aria-label={heading === "" ? "Pieces in this Article" : heading}
      className={cn(
        "border-hairline flex flex-col gap-6 border-y py-8",
        !few && "article-wide"
      )}
    >
      {heading === "" ? null : (
        <h2 className="font-editorial text-title text-ink">{heading}</h2>
      )}
      <ul
        className={cn(
          "grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6",
          !few && "md:grid-cols-3",
          shown.length > 3 && "lg:grid-cols-4"
        )}
      >
        {shown.map((piece, index) => (
          <li key={piece.id}>
            <PieceCard number={index + 1} piece={piece} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A Piece inside a sentence. When Customers can't see the Piece, only the words remain. */
export function PieceMention({
  block,
  piece,
}: {
  block: PieceMentionBlock;
  piece: PieceView | undefined;
}) {
  if (piece === undefined) {
    return block.text;
  }

  return (
    <>
      <Link
        className="article-link"
        params={{ slug: piece.slug }}
        to="/pieces/$slug"
      >
        {block.text}
      </Link>{" "}
      <span className="meta-mono text-ink-muted whitespace-nowrap">
        (
        {piece.price === null || piece.reserved
          ? piece.stateLabel
          : formatMoney(piece.price)}
        )
      </span>
    </>
  );
}

export function Photo({
  block,
  photo,
}: {
  block: PhotoBlock;
  photo: ArticlePhoto | undefined;
}) {
  if (photo === undefined) {
    return null;
  }

  const caption = block.caption ?? "";
  const wide = block.wide === true;

  return (
    <figure className={cn("flex flex-col gap-3", wide && "article-wide")}>
      <ProtectedImage
        alt={photo.alt}
        className="bg-surface-subtle h-auto w-full"
        frameClassName="w-full"
        height={photo.height ?? undefined}
        loading="lazy"
        sizes={
          wide
            ? "(max-width: 1152px) 100vw, 1152px"
            : "(max-width: 767px) 100vw, 680px"
        }
        src={imageUrl(photo.url, 960)}
        srcSet={imageSrcSet(photo.url)}
        width={photo.width ?? undefined}
      />
      {caption === "" ? null : (
        <figcaption className="text-ink-muted text-sm">{caption}</figcaption>
      )}
    </figure>
  );
}

export function Callout({ block }: { block: CalloutBlock }) {
  return (
    <aside className="border-hairline bg-surface-subtle flex flex-col gap-2 border p-6">
      <p className="eyebrow text-ink">{block.title}</p>
      <p className="text-ink-secondary text-base text-pretty whitespace-pre-line">
        {block.text}
      </p>
    </aside>
  );
}
