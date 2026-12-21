import { getCookie, getRequestHeader } from "@tanstack/react-start/server";
import type { BasePayload } from "payload";

import { asVisitor } from "@/lib/visitor.access";

import { BASE_CURRENCY, isCurrency } from "./currencies";
import type { Currency } from "./currencies";

export const CURRENCY_COOKIE = "currency";

// Regions whose own currency the shop may offer. Anywhere else gets the Base Currency.
const REGION_CURRENCIES = new Map<string, Currency>([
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

/** The currencies Customers can pay in: the Base Currency and every one with an Exchange Rate. */
export async function offeredCurrencies(
  payload: BasePayload
): Promise<Map<Currency, number>> {
  const { docs } = await payload.find({
    collection: "exchange-rates",
    pagination: false,
    ...asVisitor,
  });

  return new Map<Currency, number>([
    [BASE_CURRENCY, 1],
    ...docs.map(({ currency, rate }): [Currency, number] => [currency, rate]),
  ]);
}

/** The visitor's currency: the one they chose, else the one of their locale, else EUR. */
export async function visitorCurrency(payload: BasePayload) {
  const rates = await offeredCurrencies(payload);
  const chosen = getCookie(CURRENCY_COOKIE);
  const locale = getRequestHeader("accept-language")?.split(",")[0] ?? "";
  const region = locale.split("-")[1]?.toUpperCase() ?? "";
  const fromLocale = REGION_CURRENCIES.get(region);

  // The first offered one of: the visitor's choice, their locale's, the Base Currency
  const currency =
    [isCurrency(chosen) ? chosen : undefined, fromLocale].find(
      (candidate): candidate is Currency =>
        candidate !== undefined && rates.has(candidate)
    ) ?? BASE_CURRENCY;

  return {
    currency,
    rate: rates.get(currency) ?? 1,
    currencies: [...rates.keys()],
  };
}
