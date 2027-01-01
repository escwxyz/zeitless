import type { RefObject } from "react";

import { useOffScreen } from "@/hooks/use-off-screen";
import { cn } from "@/lib/utils";
import { PiecePrice } from "@/modules/ecommerce/catalogue/piece-price.component";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";

import { CartAction } from "./cart-action";

/**
 * On desktop, keeps the Cart action beside a gallery that runs longer than the specification. It
 * fills the empty rest of the column, so it leaves with the gallery and never covers anything.
 */
export function FollowingAction({
  piece,
  specRef,
}: {
  piece: PieceView;
  specRef: RefObject<HTMLDivElement | null>;
}) {
  // What the sticky header covers counts as gone
  const visible = useOffScreen(specRef, "-64px 0px 0px 0px");

  if (!piece.buyable) {
    return null;
  }

  return (
    <div className="following-action max-lg:hidden">
      <div
        aria-hidden={!visible}
        className={cn(
          "following-action-card border-hairline flex-col gap-4 border-y py-5 transition-opacity duration-200",
          !visible && "pointer-events-none opacity-0"
        )}
        inert={!visible}
      >
        <div className="flex items-baseline justify-between gap-4">
          <p className="font-editorial text-title text-ink min-w-0 truncate">
            {piece.title}
          </p>
          <PiecePrice className="shrink-0 text-base" piece={piece} />
        </div>
        <CartAction piece={piece} wide />
      </div>
    </div>
  );
}
