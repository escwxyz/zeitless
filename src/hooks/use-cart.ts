import { useAtom, useSetAtom } from "jotai";
import { useCallback } from "react";

import { cartAtom } from "@/atoms/cart";

export function useCart() {
  const [pieces, setPieces] = useAtom(cartAtom);

  return {
    pieces,
    has: (id: string) => pieces.includes(id),
    add: (id: string) => {
      setPieces((current) =>
        current.includes(id) ? current : [...current, id]
      );
    },
    remove: (...ids: string[]) => {
      setPieces((current) => current.filter((piece) => !ids.includes(piece)));
    },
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
