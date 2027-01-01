import { ArrowRightIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";

import { LocalTime } from "@/components/shop/local-time";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";

import { CartAction } from "./cart-action";

/** What a visitor can do with a Piece in its current state. */
export function PieceAction({
  piece,
  styleValue,
}: {
  piece: PieceView;
  styleValue?: string;
}) {
  if (piece.buyable) {
    return <CartAction piece={piece} wide />;
  }

  if (piece.state === "held" || piece.reserved) {
    return (
      <div className="border-accent/35 bg-accent-soft flex flex-col gap-2 border p-4">
        <p className="eyebrow text-accent flex items-center gap-2">
          <span aria-hidden="true" className="status-dot" />
          Held in Checkout
        </p>
        <p className="text-ink-secondary text-sm">
          Another Customer is currently checking out with this Piece. If their
          Hold expires, it returns to Available.
        </p>
      </div>
    );
  }

  if (piece.state === "scheduled" && piece.drop !== null) {
    return (
      <Link
        className="border-ink bg-ink text-surface-elevated group flex flex-col gap-1.5 border p-4 transition-opacity hover:opacity-90"
        params={{ slug: piece.drop.slug }}
        to="/drops/$slug"
      >
        <span className="eyebrow opacity-75">
          Scheduled · {piece.drop.name}
        </span>
        <span className="flex items-center justify-between gap-3 text-sm font-medium">
          <span>
            Releases <LocalTime iso={piece.drop.releaseAt} />
          </span>
          <ArrowRightIcon
            aria-hidden="true"
            className="size-4 transition-transform group-hover:translate-x-0.5"
          />
        </span>
      </Link>
    );
  }

  return (
    <div className="border-hairline bg-surface-subtle flex flex-wrap items-center justify-between gap-4 border p-4">
      <div className="flex flex-col gap-0.5">
        <span className="eyebrow text-ink">{piece.stateLabel}</span>
        <span className="text-ink-muted text-xs">
          One of one — preserved in the Archive.
        </span>
      </div>
      <Link
        className="link-editorial eyebrow text-ink"
        search={{ style: styleValue }}
        to="/shop"
      >
        <span>Browse similar</span>
        <ArrowRightIcon aria-hidden="true" className="size-3.5" />
      </Link>
    </div>
  );
}
