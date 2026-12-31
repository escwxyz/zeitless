import type { BasePayload } from "payload";

import { asVisitor } from "@/lib/visitor.access";

import { BASE_CURRENCY } from "./currencies";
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
