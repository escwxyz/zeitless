import { XIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";

import { ProtectedImage } from "@/components/shop/protected-image";
import { imageUrl } from "@/lib/image-url";
import { PiecePrice } from "@/modules/ecommerce/catalogue/piece-price.component";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";
import { capture } from "@/modules/system/analytics/analytics";
import { pieceProperties } from "@/modules/system/analytics/analytics-events";

export function UnavailableBanner({
  pieces,
  onRemoveAll,
}: {
  pieces: readonly PieceView[];
  onRemoveAll: () => void;
}) {
  if (pieces.length === 0) {
    return null;
  }

  return (
    <output className="border-accent/40 bg-accent-soft flex flex-wrap items-center gap-3 border p-4 text-sm">
      <span className="eyebrow text-accent">No longer available:</span>
      <span className="text-ink">
        {pieces.map(({ title }) => title).join(", ")}
      </span>
      <button
        className="link-editorial eyebrow text-ink ml-auto"
        onClick={onRemoveAll}
        type="button"
      >
        Remove them
      </button>
    </output>
  );
}

export function CartLineItems({
  pieces,
  onRemove,
}: {
  pieces: readonly PieceView[];
  onRemove: (id: string) => void;
}) {
  return (
    <ul className="border-hairline flex flex-col border-t lg:col-span-7">
      {pieces.map((piece) => (
        <li
          className="border-hairline flex items-center gap-3.5 border-b py-5 sm:gap-5"
          key={piece.id}
        >
          <Link
            className="aspect-piece bg-surface-subtle w-16 shrink-0 overflow-hidden sm:w-24"
            params={{ slug: piece.slug }}
            to="/pieces/$slug"
          >
            <ProtectedImage
              alt={piece.photos[0]?.alt ?? ""}
              className="size-full object-cover"
              src={imageUrl(piece.photos[0]?.url ?? "", 320)}
            />
          </Link>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="eyebrow text-ink-muted truncate">
              {piece.brands.join(" × ")}
            </span>
            <Link
              className="text-ink hover:text-ink-secondary line-clamp-2 font-medium transition-colors sm:truncate"
              params={{ slug: piece.slug }}
              to="/pieces/$slug"
            >
              {piece.title}
            </Link>
            <span className="meta-mono text-ink-muted">
              Size {piece.sizeLabel} · {piece.condition}
            </span>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2.5">
            <PiecePrice className="text-base" piece={piece} />
            <button
              aria-label={`Remove ${piece.title}`}
              className="eyebrow text-ink-muted hover:text-ink inline-flex min-h-9 items-center gap-1 transition-colors"
              onClick={() => {
                capture("cart:piece_remove", pieceProperties(piece));
                onRemove(piece.id);
              }}
              type="button"
            >
              <XIcon aria-hidden="true" className="size-3.5" />
              Remove
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
