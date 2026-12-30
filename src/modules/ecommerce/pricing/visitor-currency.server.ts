import { getCookie, getRequestHeader } from "@tanstack/react-start/server";
import type { BasePayload } from "payload";

import { visitorCountry } from "@/modules/ecommerce/shipping/visitor-country.server";

import { defaultCurrency, isCurrency } from "./currencies";
import type { Currency } from "./currencies";
import { offeredCurrencies } from "./offered-currencies.server";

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
