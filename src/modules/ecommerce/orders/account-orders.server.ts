import type { BasePayload } from "payload";

import {
  findPieces,
  linePieces,
} from "@/modules/ecommerce/catalogue/pieces.server";
import { asCommerce } from "@/modules/ecommerce/commerce/commerce.access";
import type { Money } from "@/modules/ecommerce/pricing/money";
import type { Order } from "@/payload-types";

import { ORDER_STATE_LABELS } from "./order-state";
import { ORDER_FIELDS, orderView } from "./order-view.server";
import type { OrderView } from "./order-view.server";
import { UNKNOWN_PIECE_TITLE } from "./shipments.server";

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

/** An Order as the Account's list shows it. */
export interface OrderListing {
  orderNumber: string;
  state: Order["state"];
  stateLabel: string;
  paidAt: string;
  total: Money;
  pieces: string[];
}

/** The same Orders with only what a list of them shows, in two reads however many there are. */
export async function accountOrderList(
  payload: BasePayload,
  accountId: string
): Promise<OrderListing[]> {
  const { docs } = await payload.find({
    collection: "orders",
    where: { account: { equals: accountId } },
    select: {
      orderNumber: true,
      state: true,
      paidAt: true,
      currency: true,
      total: true,
      lines: true,
    },
    depth: 0,
    sort: "-paidAt",
    pagination: false,
    ...asCommerce,
  });

  const pieces = await findPieces(
    payload,
    docs.flatMap(({ lines }) => linePieces(lines))
  );

  const titles = new Map(pieces.map(({ id, title }) => [id, title]));

  return docs.map((order) => ({
    orderNumber: order.orderNumber,
    state: order.state,
    stateLabel: ORDER_STATE_LABELS[order.state],
    paidAt: order.paidAt,
    total: { amount: order.total, currency: order.currency },
    pieces: linePieces(order.lines).map(
      (id) => titles.get(id) ?? UNKNOWN_PIECE_TITLE
    ),
  }));
}
