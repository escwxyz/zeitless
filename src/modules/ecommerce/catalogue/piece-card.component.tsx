import { CheckIcon, PlusIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";

import { ProtectedImage } from "@/components/shop/protected-image";
import { useAddToCart } from "@/hooks/use-add-to-cart";
import { imageSrcSet, imageUrl } from "@/lib/image-url";
import { cn } from "@/lib/utils";

import { PiecePrice } from "./piece-price.component";
import type { PieceView } from "./piece-view";

const pad3 = (value: number) => String(value).padStart(3, "0");

const releaseDate = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
});

function StateBadge({ piece }: { piece: PieceView }) {
  if (piece.reserved) {
    return (
      <span className="eyebrow border-hairline bg-surface-elevated/92 text-ink inline-flex items-center gap-2 border px-2.5 py-1 backdrop-blur-xs">
        <span aria-hidden="true" className="status-dot" />
        Held
      </span>
    );
  }

  if (piece.state === "scheduled" && piece.drop !== null) {
    return (
      <span className="eyebrow border-hairline bg-surface-elevated/92 text-ink inline-flex items-center border px-2.5 py-1 backdrop-blur-xs">
        Drop · {releaseDate.format(new Date(piece.drop.releaseAt))}
      </span>
    );
  }

  if (piece.price === null) {
    return (
      <span className="eyebrow border-hairline bg-surface-elevated/92 text-ink-muted inline-flex items-center border px-2.5 py-1 backdrop-blur-xs">
        {piece.stateLabel}
      </span>
    );
  }

  if (piece.previousPrice !== null) {
    return (
      <span className="eyebrow border-accent/30 bg-surface-elevated/92 text-accent inline-flex items-center border px-2.5 py-1 backdrop-blur-xs">
        Reduced
      </span>
    );
  }

  return null;
}

/**
 * Puts a Piece in the Cart from its card. It can be tapped a little beyond its edge. `iconOnly`
 * drops the label on phones, where two cards share the width.
 */
function QuickAdd({
  piece,
  iconOnly,
}: {
  piece: PieceView;
  iconOnly: boolean;
}) {
  const { addToCart, has } = useAddToCart();
  const inCart = has(piece.id);
  const labelClass = iconOnly ? "max-md:hidden" : undefined;

  return (
    <button
      aria-label={
        inCart
          ? `${piece.title} is in your Cart`
          : `Add ${piece.title} to your Cart`
      }
      className={cn(
        "eyebrow piece-card-action absolute right-2 bottom-2 z-10 inline-flex min-h-9 items-center justify-center gap-1.5 border px-3 before:absolute before:-inset-1.5 sm:right-3 sm:bottom-3",
        iconOnly && "max-md:w-9 max-md:px-0",
        inCart
          ? "border-ink bg-ink text-surface-elevated"
          : "border-hairline-strong bg-surface-elevated/95 text-ink hover:border-ink hover:bg-ink hover:text-surface-elevated fine:translate-y-1 fine:opacity-0 fine:group-focus-within:translate-y-0 fine:group-focus-within:opacity-100 fine:group-hover:translate-y-0 fine:group-hover:opacity-100"
      )}
      disabled={inCart}
      onClick={(event) => {
        addToCart(piece.id, piece.photos[0]?.url, event.currentTarget);
      }}
      type="button"
    >
      {inCart ? (
        <>
          <CheckIcon aria-hidden="true" className="size-3.5" weight="bold" />
          <span className={labelClass}>In Cart</span>
        </>
      ) : (
        <>
          <PlusIcon aria-hidden="true" className="size-3.5" weight="bold" />
          <span className={labelClass}>Cart</span>
        </>
      )}
    </button>
  );
}

export function PieceCard({
  piece,
  number,
  priority = false,
  editorial = false,
  sizes,
}: {
  piece: PieceView;
  number: number;
  priority?: boolean;
  editorial?: boolean;
  sizes?: string;
}) {
  const [photo, next] = piece.photos;
  const gone = piece.price === null;
  const when = piece.season ?? piece.era;

  return (
    <article className="piece-card-container group relative flex h-full flex-col">
      <div className="aspect-piece bg-surface-subtle border-hairline/70 group-hover:border-hairline-strong relative overflow-hidden border transition-colors duration-200">
        <Link
          aria-label={`${piece.brands.join(" × ")} — ${piece.title}`}
          className="block size-full"
          params={{ slug: piece.slug }}
          to="/pieces/$slug"
          viewTransition
        >
          {photo === undefined ? null : (
            <ProtectedImage
              alt={photo.alt}
              className={cn(
                "vt-piece piece-card-media fine:group-hover:scale-102 size-full object-cover",
                next !== undefined && "fine:group-hover:opacity-0",
                gone && "opacity-80 grayscale"
              )}
              frameClassName="absolute inset-0"
              fetchPriority={priority ? "high" : undefined}
              loading={priority ? undefined : "lazy"}
              sizes={
                sizes ??
                (editorial
                  ? "(max-width: 767px) 100vw, 48vw"
                  : "(max-width: 767px) 50vw, (max-width: 1279px) 33vw, 24vw")
              }
              src={imageUrl(photo.url, editorial ? 960 : 640)}
              srcSet={imageSrcSet(photo.url)}
              style={{ "--vt": `piece-${piece.id}` }}
            />
          )}
          {next === undefined ? null : (
            <ProtectedImage
              alt=""
              className="fine:group-hover:opacity-100 size-full object-cover opacity-0 transition-opacity duration-300 ease-out"
              frameClassName="absolute inset-0"
              loading="lazy"
              src={imageUrl(next.url, editorial ? 960 : 640)}
            />
          )}
        </Link>

        <div className="pointer-events-none absolute top-2 left-2 z-10 sm:top-3 sm:left-3">
          <StateBadge piece={piece} />
        </div>

        {piece.buyable ? (
          <QuickAdd iconOnly={!editorial} piece={piece} />
        ) : null}
      </div>

      <Link
        className="piece-card-meta flex-1 pt-3.5"
        params={{ slug: piece.slug }}
        to="/pieces/$slug"
        viewTransition
      >
        <div className="flex items-baseline justify-between gap-3">
          <span className="eyebrow text-ink-muted truncate">
            {piece.brands.join(" × ")}
          </span>
          <span className="piece-card-index meta-mono text-ink-muted shrink-0 text-xs">
            No. {pad3(number)}
          </span>
        </div>

        <h3 className="piece-card-title text-ink group-hover:text-ink-secondary line-clamp-2 text-sm leading-snug font-medium transition-colors">
          {piece.title}
        </h3>

        <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 pt-1.5">
          <span className="meta-mono text-ink-muted">
            {[piece.sizeLabel, piece.condition, when]
              .filter((part) => part !== null)
              .join(" · ")}
          </span>
          <PiecePrice className="text-sm" piece={piece} />
        </div>

        {editorial && piece.measurements.length > 0 ? (
          <p className="meta-mono text-ink-muted border-hairline mt-2 border-t pt-2 text-xs">
            {piece.measurements
              .slice(0, 3)
              .map(({ name, cm }) => `${name} ${cm} cm`)
              .join(" · ")}
          </p>
        ) : null}
      </Link>
    </article>
  );
}
