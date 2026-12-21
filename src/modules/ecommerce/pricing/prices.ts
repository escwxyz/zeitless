import { DAY_MS } from "@/lib/clock";

import { BASE_CURRENCY } from "./currencies";
import type { Currency } from "./currencies";

/** How far back the Previous Price looks from a Price Reduction, by law (§11 PAngV). */
export const PREVIOUS_PRICE_DAYS = 30;

/**
 * A Price, or a Shipping Rate, in cents of the Base Currency, converted at an Exchange Rate and
 * rounded to a whole unit of the other currency: €85.00 at 1.08 is $92, not $91.80. The Base
 * Currency is never rounded, so a Price in EUR is charged exactly as Staff set it.
 */
export function convertedPrice(
  baseCents: number,
  currency: Currency,
  rate: number
): number {
  if (currency === BASE_CURRENCY) {
    return baseCents;
  }

  return Math.round((baseCents * rate) / 100) * 100;
}

export interface PricePoint {
  /** In cents of the Base Currency. */
  price: number;
  /** When this Price took effect. */
  from: string | Date;
}

/**
 * The Previous Price to show struck through beside a reduced Piece: its lowest Price in the 30
 * days before the latest change, if that is higher than the current Price. `null` when the latest
 * change was not a reduction against that lowest Price.
 */
export function previousPrice(history: readonly PricePoint[]): number | null {
  const points = history
    .map(({ price, from }) => ({ price, from: new Date(from).getTime() }))
    .toSorted((a, b) => a.from - b.from);

  const current = points.at(-1);

  if (current === undefined || points.length < 2) {
    return null;
  }

  const windowStart = current.from - PREVIOUS_PRICE_DAYS * DAY_MS;

  // A Price counts if it was in effect at any moment of the window
  const inWindow = points
    .slice(0, -1)
    .flatMap(({ price }, index) =>
      points[index + 1].from > windowStart ? [price] : []
    );

  const lowest = Math.min(...inWindow);

  return lowest > current.price ? lowest : null;
}
