import type { RefObject } from "react";

import { useIsLeaving } from "@/hooks/use-is-leaving";
import { useOffScreen } from "@/hooks/use-off-screen";
import { cn } from "@/lib/utils";
import { PiecePrice } from "@/modules/ecommerce/catalogue/piece-price.component";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";

import { CartAction } from "./cart-action";

/** On phones, the Price and Cart action while the ones in the specification are off screen. */
export function StickyMobileBar({
  piece,
  actionRef,
}: {
  piece: PieceView;
  actionRef: RefObject<HTMLDivElement | null>;
}) {
  const hidden = !useOffScreen(actionRef);
  const leaving = useIsLeaving();

  // Gone at once when leaving, so the page transition doesn't fade or slide it out
  if (!piece.buyable || leaving) {
    return null;
  }

  return (
    <div
      aria-hidden={hidden}
      className={cn(
        "sticky-mobile-bar border-hairline bg-surface-elevated/95 fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t py-3 backdrop-blur-md transition-transform duration-200 lg:hidden",
        hidden && "pointer-events-none translate-y-full opacity-0"
      )}
      inert={hidden}
    >
      <PiecePrice className="min-w-0 text-base" piece={piece} />
      <CartAction piece={piece} />
    </div>
  );
}
