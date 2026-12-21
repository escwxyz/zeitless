import type { BasePayload } from "payload";

import { asCommerce } from "@/modules/ecommerce/commerce/commerce.access";
import type { Checkout } from "@/payload-types";

export async function findCheckout(
  payload: BasePayload,
  id: string
): Promise<Checkout | null> {
  return await payload.findByID({
    collection: "checkouts",
    id,
    depth: 0,
    disableErrors: true,
    ...asCommerce,
  });
}
