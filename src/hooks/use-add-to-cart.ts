import { useSetAtom } from "jotai";
import { useCallback } from "react";

import { cartFlightsAtom } from "@/atoms/ui";
import { useCart } from "@/hooks/use-cart";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";
import { capture } from "@/modules/system/analytics/analytics";
import { pieceProperties } from "@/modules/system/analytics/analytics-events";

let flightIds = 0;

/**
 * Puts a Piece in the Cart and flies its thumbnail from `source` to the HUD's Cart. The panel
 * stays closed (DESIGN.md §10).
 */
export function useAddToCart() {
  const cart = useCart();
  const setFlights = useSetAtom(cartFlightsAtom);
  const { add } = cart;

  const addToCart = useCallback(
    (piece: PieceView, source?: Element | null) => {
      const photo = piece.photos[0]?.url;
      add(piece.id);
      capture("cart:piece_add", pieceProperties(piece));

      if (
        photo === undefined ||
        source === undefined ||
        source === null ||
        matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        return;
      }

      const box = source.getBoundingClientRect();
      flightIds += 1;

      setFlights((flights) => [
        ...flights,
        {
          id: flightIds,
          src: photo,
          from: {
            x: box.left + box.width / 2,
            y: box.top + box.height / 2,
            size: 56,
          },
        },
      ]);
    },
    [add, setFlights]
  );

  return { ...cart, addToCart };
}
