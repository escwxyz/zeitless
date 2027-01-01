import type { Commerce } from "@/modules/ecommerce/commerce/commerce.server";
import { currentSession } from "@/modules/system/auth/session.server";
import type { Order } from "@/payload-types";

import type { OrderAccess } from "./order-access.schema";

/** The Order, if the Customer calling the current server function may open it. */
export async function findAccessibleOrder(
  commerce: Commerce,
  access: OrderAccess
): Promise<Order | null> {
  if (access.by === "link") {
    return await commerce.findOrderByLink(access.token);
  }

  const session = await currentSession();

  return session === null
    ? null
    : await commerce.findOrderByNumber(access.orderNumber, {
        accountId: session.user.id,
      });
}
