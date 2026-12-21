import type { Currency } from "./currencies";

/** An amount in minor units of one currency, as the storefront shows it. */
export interface Money {
  amount: number;
  currency: Currency;
}

/** Prints an amount for the storefront, without cents when it is a whole amount. */
export function formatMoney({ amount, currency }: Money): string {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    minimumFractionDigits: amount % 100 === 0 ? 0 : 2,
  }).format(amount / 100);
}
