import { getCookie, getRequestHeader } from "@tanstack/react-start/server";
import type { BasePayload } from "payload";

import { asVisitor } from "@/lib/visitor.access";
import { visitorCountry } from "@/modules/ecommerce/shipping/visitor-country.server";

import { BASE_CURRENCY, countryCurrency, isCurrency } from "./currencies";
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

/** The visitor's currency: the one they chose, else the one of their country, else EUR. */
export async function visitorCurrency(payload: BasePayload) {
  const rates = await offeredCurrencies(payload);
  const chosen = getCookie("currency");
  const locale = getRequestHeader("accept-language")?.split(",")[0] ?? "";
  // Their browser's region only stands in for a country that isn't known
  const country = visitorCountry() ?? locale.split("-")[1]?.toUpperCase() ?? "";

  // The first offered one of: the visitor's choice, their country's, the Base Currency
  const currency =
    [isCurrency(chosen) ? chosen : undefined, countryCurrency(country)].find(
      (candidate): candidate is Currency =>
        candidate !== undefined && rates.has(candidate)
    ) ?? BASE_CURRENCY;

  return {
    currency,
    rate: rates.get(currency) ?? 1,
    currencies: [...rates.keys()],
  };
}
