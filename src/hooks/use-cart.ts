import { useAtom, useSetAtom } from "jotai";
import { useCallback } from "react";

import { cartAtom } from "@/atoms/cart";

/** Takes Pieces out of the Cart, for use in an effect. The function never changes. */
export function useRemoveFromCart(): (...ids: string[]) => void {
  const setPieces = useSetAtom(cartAtom);

  return useCallback(
    (...ids) => {
      setPieces((current) => current.filter((piece) => !ids.includes(piece)));
    },
    [setPieces]
  );
}

export function useCart() {
  const [pieces, setPieces] = useAtom(cartAtom);
  const remove = useRemoveFromCart();

  return {
    pieces,
    has: (id: string) => pieces.includes(id),
    add: (id: string) => {
      setPieces((current) =>
        current.includes(id) ? current : [...current, id]
      );
    },
    remove,
    clear: () => {
      setPieces([]);
    },
  };
}

/** Empties the Cart, for when its Pieces have been paid for. The function never changes. */
export function useEmptyCart(): () => void {
  const setPieces = useSetAtom(cartAtom);

  return useCallback(() => {
    setPieces([]);
  }, [setPieces]);
}
