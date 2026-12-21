import type { BasePayload } from "payload";

import { relationId } from "@/lib/relations";
import {
  findPieces,
  linePieces,
} from "@/modules/ecommerce/catalogue/pieces.server";
import { money } from "@/modules/system/notifications/email-message";
import type { OrderSummary } from "@/modules/system/notifications/email-message";
import type { Order } from "@/payload-types";

/** An Order as its emails show it: Piece titles and formatted amounts. */
export async function orderSummary(
  payload: BasePayload,
  order: Order
): Promise<OrderSummary> {
  const pieces = await findPieces(payload, linePieces(order.lines));
  const titles = new Map(pieces.map(({ id, title }) => [id, title]));

  return {
    orderNumber: order.orderNumber,
    lines: order.lines.map(({ piece, amount }) => ({
      title: titles.get(relationId(piece)!) ?? "Piece",
      price: money(amount, order.currency),
    })),
    shipping: money(order.shippingAmount, order.currency),
    total: money(order.total, order.currency),
  };
}
