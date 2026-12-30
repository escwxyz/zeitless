/** The currency every Price is set in and the shop accounts in. */
export const BASE_CURRENCY = "EUR";

/**
 * Currencies a Customer can pay in besides the Base Currency. All of them have two decimal
 * places: a zero-decimal currency such as JPY needs its own handling of minor units first.
 */
export const OTHER_CURRENCIES = [
  "USD",
  "GBP",
  "CHF",
  "SEK",
  "DKK",
  "NOK",
  "PLN",
  "CZK",
  "CAD",
  "AUD",
] as const;

export const CURRENCIES = [BASE_CURRENCY, ...OTHER_CURRENCIES] as const;

export type Currency = (typeof CURRENCIES)[number];

/** A currency that needs an Exchange Rate. */
export type OtherCurrency = (typeof OTHER_CURRENCIES)[number];

export const isCurrency = (value: string | undefined): value is Currency =>
  CURRENCIES.some((currency) => currency === value);

// Countries whose own currency the shop may offer. Anywhere else gets the Base Currency.
const COUNTRY_CURRENCIES = new Map<string, Currency>([
  ["US", "USD"],
  ["GB", "GBP"],
  ["CH", "CHF"],
  ["SE", "SEK"],
  ["DK", "DKK"],
  ["NO", "NOK"],
  ["PL", "PLN"],
  ["CZ", "CZK"],
  ["CA", "CAD"],
  ["AU", "AUD"],
]);

/** The currency a visitor from a country sees until they choose one: its own, if offered. */
export function defaultCurrency(
  country: string,
  offered: readonly Currency[]
): Currency {
  const local = COUNTRY_CURRENCIES.get(country);

  return local !== undefined && offered.includes(local) ? local : BASE_CURRENCY;
}
