import { Link } from "@tanstack/react-router";

import { PiecePrice } from "./piece-price.component";
import type { PieceView } from "./piece-view";

export function PieceCard({ piece }: { piece: PieceView }) {
  const [photo] = piece.photos;

  return (
    <Link
      className="group flex flex-col gap-2"
      params={{ slug: piece.slug }}
      to="/pieces/$slug"
    >
      <div className="bg-muted aspect-[3/4] overflow-hidden">
        {photo === undefined ? null : (
          <img
            alt={photo.alt}
            className="size-full object-cover transition group-hover:scale-105"
            loading="lazy"
            src={photo.url}
          />
        )}
      </div>
      <div className="flex flex-col text-sm">
        <span className="font-medium">{piece.brands.join(" × ")}</span>
        <span>{piece.title}</span>
        <span className="text-muted-foreground">{piece.sizeLabel}</span>
        <PiecePrice piece={piece} />
      </div>
    </Link>
  );
}
