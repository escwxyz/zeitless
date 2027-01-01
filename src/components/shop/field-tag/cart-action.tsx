import { ArrowRightIcon } from "@phosphor-icons/react";
import { useSetAtom } from "jotai";

import { cartOpenAtom } from "@/atoms/ui";
import { useAddToCart } from "@/hooks/use-add-to-cart";
import { cn } from "@/lib/utils";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";

/** Puts a Piece in the Cart, or opens the Cart once it is there. */
export function CartAction({
  piece,
  wide = false,
}: {
  piece: PieceView;
  wide?: boolean;
}) {
  const { addToCart, has } = useAddToCart();
  const openCart = useSetAtom(cartOpenAtom);
  const inCart = has(piece.id);

  return (
    <button
      className={cn(
        inCart ? "btn-secondary" : "btn-primary",
        "px-4 whitespace-nowrap sm:px-6",
        wide && "w-full"
      )}
      onClick={(event) => {
        if (inCart) {
          openCart(true);
        } else {
          addToCart(piece.id, piece.photos[0]?.url, event.currentTarget);
        }
      }}
      type="button"
    >
      <span>{inCart ? "In Cart · Open Cart" : "Add to Cart"}</span>
      {inCart ? (
        <ArrowRightIcon aria-hidden="true" className="size-3.5" />
      ) : null}
    </button>
  );
}
