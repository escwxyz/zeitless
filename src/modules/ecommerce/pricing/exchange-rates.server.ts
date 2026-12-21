import type { BasePayload } from "payload";

import { CommerceError } from "@/modules/ecommerce/commerce/commerce-error";
import { asCommerce } from "@/modules/ecommerce/commerce/commerce.access";

import { BASE_CURRENCY } from "./currencies";
import type { Currency } from "./currencies";

/** How many of `currency` one unit of the Base Currency buys, from Staff's Exchange Rates. */
export async function exchangeRate(
  payload: BasePayload,
  currency: Currency
): Promise<number> {
  if (currency === BASE_CURRENCY) {
    return 1;
  }

  const { docs } = await payload.find({
    collection: "exchange-rates",
    where: { currency: { equals: currency } },
    limit: 1,
    ...asCommerce,
  });

  const rate = docs[0]?.rate;

  if (rate === undefined) {
    throw new CommerceError(
      "unsupported-currency",
      `The shop doesn't sell in ${currency}.`
    );
  }

  return rate;
}
