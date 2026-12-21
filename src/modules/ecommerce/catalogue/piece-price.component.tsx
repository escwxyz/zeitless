import { formatMoney } from "@/modules/ecommerce/pricing/money";

import type { PieceView } from "./piece-view";

/** A Piece's Price, with its Previous Price struck through when it was reduced. */
export function PiecePrice({ piece }: { piece: PieceView }) {
  if (piece.price === null) {
    return <span className="text-muted-foreground">{piece.stateLabel}</span>;
  }

  return (
    <span className="flex items-baseline gap-2">
      {piece.previousPrice === null ? null : (
        <s className="text-muted-foreground">
          <span className="sr-only">Previous price </span>
          {formatMoney(piece.previousPrice)}
        </s>
      )}
      <span className="font-medium">{formatMoney(piece.price)}</span>
      {piece.reserved ? (
        <span className="text-muted-foreground text-xs uppercase">
          Reserved
        </span>
      ) : null}
    </span>
  );
}
