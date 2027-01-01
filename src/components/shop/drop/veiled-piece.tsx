import { Link } from "@tanstack/react-router";

import { pad2 } from "@/components/shop/countdown";
import { ProtectedImage } from "@/components/shop/protected-image";
import { imageUrl } from "@/lib/image-url";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";
import { formatMoney } from "@/modules/ecommerce/pricing/money";

export function VeiledPiece({
  piece,
  number,
}: {
  piece: PieceView;
  number: number;
}) {
  const [photo] = piece.photos;

  return (
    <Link
      className="group flex flex-col gap-3"
      params={{ slug: piece.slug }}
      to="/pieces/$slug"
    >
      <div className="aspect-piece border-hairline bg-surface-subtle relative overflow-hidden border">
        {photo === undefined ? null : (
          <ProtectedImage
            alt={photo.alt}
            className="fine:group-hover:scale-100 size-full scale-105 object-cover blur-md transition-transform duration-500 ease-out"
            loading="lazy"
            src={imageUrl(photo.url, 640)}
          />
        )}
        <div className="bg-surface/45 absolute inset-0" />
        <span className="eyebrow border-hairline bg-surface-elevated/92 text-ink absolute top-3 left-3 border px-2.5 py-1">
          Scheduled
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="eyebrow text-ink-muted truncate">
            {piece.brands.join(" × ")}
          </span>
          <span className="meta-mono text-ink-muted text-xs">
            No. {pad2(number)}
          </span>
        </div>
        <span className="text-ink text-sm font-medium">{piece.title}</span>
        <span className="meta-mono text-ink-secondary">
          Size {piece.sizeLabel}
          {piece.price === null ? "" : ` · ${formatMoney(piece.price)}`}
        </span>
      </div>
    </Link>
  );
}
