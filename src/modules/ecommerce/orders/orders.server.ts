import type { BasePayload } from "payload";

import { CommerceError } from "@/modules/ecommerce/commerce/commerce-error";
import { asCommerce } from "@/modules/ecommerce/commerce/commerce.access";
import type { Order } from "@/payload-types";

export async function findOrder(
  payload: BasePayload,
  id: string
): Promise<Order> {
  const order = await payload.findByID({
    collection: "orders",
    id,
    depth: 0,
    disableErrors: true,
    ...asCommerce,
  });

  if (order === null) {
    throw new CommerceError("not-found", "There is no such Order.");
  }

  return order;
}
