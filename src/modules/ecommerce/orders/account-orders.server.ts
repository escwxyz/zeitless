import type { BasePayload } from "payload";

import { asCommerce } from "@/modules/ecommerce/commerce/commerce.access";

import { ORDER_FIELDS, orderView } from "./order-view.server";
import type { OrderView } from "./order-view.server";

/** Every Order of one Account, newest first. The caller has checked who is signed in. */
export async function accountOrders(
  payload: BasePayload,
  accountId: string
): Promise<OrderView[]> {
  const { docs } = await payload.find({
    collection: "orders",
    where: { account: { equals: accountId } },
    select: ORDER_FIELDS,
    depth: 0,
    sort: "-paidAt",
    pagination: false,
    ...asCommerce,
  });

  return await Promise.all(
    docs.map(async (order) => await orderView(payload, order))
  );
}
