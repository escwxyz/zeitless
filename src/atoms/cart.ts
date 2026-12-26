import { atomWithStorage } from "jotai/utils";
import { z } from "zod";

const CART_KEY = "cart";

// The Pieces a Customer intends to buy, kept in their browser. A Cart reserves nothing: only a
// Checkout holds Pieces.
export const cartAtom = atomWithStorage<string[]>(CART_KEY, []);

const storedCart = z.array(z.string());

/** The Cart as stored, read outside React, such as in a client-side loader. */
export function readStoredCart(): string[] {
  const stored = localStorage.getItem(CART_KEY);

  if (stored === null) {
    return [];
  }

  try {
    const parsed = storedCart.safeParse(JSON.parse(stored));

    return parsed.success ? parsed.data : [];
  } catch {
    // Not JSON: written by something else. Treat it as an empty Cart.
    return [];
  }
}

/** The Cart's Pieces the shop no longer shows, such as ones Staff took back to Draft. */
export function missingFrom(
  ids: readonly string[],
  found: readonly { id: string }[]
): string[] {
  const known = new Set(found.map(({ id }) => id));

  return ids.filter((id) => !known.has(id));
}
