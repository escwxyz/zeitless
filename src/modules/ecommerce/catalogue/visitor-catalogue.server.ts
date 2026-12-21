import { shopPayload } from "@/lib/payload.server";
import { visitorCurrency } from "@/modules/ecommerce/pricing/visitor-currency.server";

import { createCatalogue } from "./catalogue.server";

/** The Catalogue as a visitor may read it (no Drafts, no Costs), priced in their currency. */
export async function visitorCatalogue() {
  const payload = await shopPayload();

  return createCatalogue(payload, await visitorCurrency(payload));
}
