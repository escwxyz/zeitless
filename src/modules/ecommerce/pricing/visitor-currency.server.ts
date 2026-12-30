import { getCookie, getRequestHeader } from "@tanstack/react-start/server";
import type { BasePayload } from "payload";

import { asVisitor } from "@/lib/visitor.access";
import { visitorCountry } from "@/modules/ecommerce/shipping/visitor-country.server";

import { BASE_CURRENCY, defaultCurrency, isCurrency } from "./currencies";
import type { Currency } from "./currencies";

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

/** The currency the visitor chose themselves, or null while it still follows their country. */
export function chosenCurrency(): Currency | null {
  const chosen = getCookie("currency");

  return isCurrency(chosen) ? chosen : null;
}

/** The visitor's currency: the one they chose, else the one of their country, else EUR. */
export async function visitorCurrency(payload: BasePayload) {
  const rates = await offeredCurrencies(payload);
  const currencies = [...rates.keys()];
  const chosen = chosenCurrency();
  const locale = getRequestHeader("accept-language")?.split(",")[0] ?? "";
  // Their browser's region only stands in for a country that isn't known
  const country = visitorCountry() ?? locale.split("-")[1]?.toUpperCase() ?? "";

  // A choice the shop no longer offers counts as none
  const currency =
    chosen !== null && rates.has(chosen)
      ? chosen
      : defaultCurrency(country, currencies);

  return {
    currency,
    rate: rates.get(currency) ?? 1,
    currencies,
  };
}
