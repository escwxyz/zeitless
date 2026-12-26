import { ArrowRightIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";

import { PieceCard } from "@/modules/ecommerce/catalogue/piece-card.component";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";

export function RelatedPieces({
  pieces,
  styleValue,
}: {
  pieces: readonly PieceView[];
  styleValue?: string;
}) {
  if (pieces.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="related-heading"
      className="border-hairline mx-auto flex w-full max-w-[1440px] flex-col gap-8 border-t px-5 pt-14 md:px-10"
    >
      <div className="flex items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="eyebrow text-ink-muted">Curated Context</p>
          <h2
            className="font-editorial text-title text-ink"
            id="related-heading"
          >
            More from the Catalogue
          </h2>
        </div>
        <Link
          className="link-editorial eyebrow text-ink shrink-0"
          search={{ style: styleValue }}
          to="/"
        >
          <span>View all</span>
          <ArrowRightIcon aria-hidden="true" className="size-3.5" />
        </Link>
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-7">
        {pieces.slice(0, 4).map((other, index) => (
          <li key={other.id}>
            <PieceCard number={index + 1} piece={other} />
          </li>
        ))}
      </ul>
    </section>
  );
}
