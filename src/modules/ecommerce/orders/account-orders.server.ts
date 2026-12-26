import type { AuthenticatedUser, BasePayload } from "payload";

import { ORDER_FIELDS, orderView } from "./order-view.server";
import type { OrderView } from "./order-view.server";

/**
 * Every Order of a signed-in Account, newest first. Read as that user, so Payload's access rules
 * apply. The Account is matched as well because Staff may read everyone's Orders.
 */
export async function accountOrders(
  payload: BasePayload,
  user: AuthenticatedUser
): Promise<OrderView[]> {
  const { docs } = await payload.find({
    collection: "orders",
    where: { account: { equals: user.id } },
    select: ORDER_FIELDS,
    depth: 0,
    sort: "-paidAt",
    pagination: false,
    overrideAccess: false,
    user,
  });

  return await Promise.all(
    docs.map(async (order) => await orderView(payload, order))
  );
}
