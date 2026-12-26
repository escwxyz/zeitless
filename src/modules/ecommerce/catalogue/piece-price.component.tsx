import { ScrambleText } from "@/components/shop/motion/scramble-text";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/modules/ecommerce/pricing/money";

import type { PieceView } from "./piece-view";

export function PiecePrice({
  piece,
  className,
}: {
  piece: PieceView;
  className?: string;
}) {
  if (piece.price === null) {
    return (
      <span className={cn("eyebrow text-ink-muted", className)}>
        {piece.stateLabel}
      </span>
    );
  }

  const reduced = piece.previousPrice !== null;

  return (
    <span
      className={cn("meta-mono inline-flex items-baseline gap-2", className)}
    >
      {piece.previousPrice === null ? null : (
        <s className="text-ink-muted font-normal">
          <span className="sr-only">Previous price </span>
          {formatMoney(piece.previousPrice)}
        </s>
      )}
      <ScrambleText
        className={cn("font-medium", reduced ? "text-accent" : "text-ink")}
        value={formatMoney(piece.price)}
      />
    </span>
  );
}
