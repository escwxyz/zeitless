import type { BasePayload } from "payload";

import { asVisitor } from "@/lib/visitor.access";
import { AN_HOUR, keep } from "@/modules/system/kept-data/kept-data.server";

import { BASE_CURRENCY } from "./currencies";
import type { Currency } from "./currencies";

const keptRates = keep(
  { of: ["exchange-rates"], atMost: AN_HOUR },
  async (payload) => {
    const { docs } = await payload.find({
      collection: "exchange-rates",
      pagination: false,
      ...asVisitor,
    });

    return docs.map(({ currency, rate }): [Currency, number] => [
      currency,
      rate,
    ]);
  }
);

/**
 * The currencies Customers can pay in: the Base Currency and every one with an Exchange Rate. For
 * showing prices: Checkout reads its rate itself, with `exchangeRate`.
 */
export async function offeredCurrencies(
  payload: BasePayload
): Promise<Map<Currency, number>> {
  return new Map<Currency, number>([
    [BASE_CURRENCY, 1],
    ...(await keptRates(payload)),
  ]);
}
