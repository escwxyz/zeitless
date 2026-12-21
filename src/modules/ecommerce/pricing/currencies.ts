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
