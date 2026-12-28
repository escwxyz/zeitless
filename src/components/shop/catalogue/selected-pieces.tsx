import { ArrowRightIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";

import { PieceCard } from "@/modules/ecommerce/catalogue/piece-card.component";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";

export function SelectedPieces({ pieces }: { pieces: PieceView[] }) {
  if (pieces.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="selection-title"
      className="home-spread mt-10 lg:mt-2"
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-2 lg:mb-8">
        <h2 className="font-editorial text-headline" id="selection-title">
          Selected pieces
        </h2>
        <Link className="edit-link text-sm" to="/shop">
          View all <ArrowRightIcon aria-hidden="true" />
        </Link>
      </div>
      <ul className="home-selection grid grid-cols-2 items-start gap-x-4 gap-y-10 sm:gap-x-8 lg:grid-cols-12 lg:gap-y-20">
        {pieces.map((piece, index) => (
          <li className="scroll-reveal min-w-0" key={piece.id}>
            <PieceCard
              sizes="(min-width: 1440px) 664px, 48vw"
              number={index + 1}
              piece={piece}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
