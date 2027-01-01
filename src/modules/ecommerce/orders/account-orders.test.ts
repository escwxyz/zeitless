import { env } from "cloudflare:workers";
import { assert, beforeAll, describe, expect, it } from "vite-plus/test";

import { saveAccountAddress } from "@/modules/ecommerce/shipping/account-addresses.server";
import {
  customer,
  MINUTE,
  openShop,
  paidEvent,
  paidOrder,
  seedPiece,
  seedSettings,
  shipTo,
} from "@/test/shop";
import type { Shop } from "@/test/shop";

import { accountOrderList, accountOrders } from "./account-orders.server";
import { orderView } from "./order-view.server";

let shop: Shop;

/** An Account, written as Better Auth would. */
async function account() {
  const id = crypto.randomUUID();
  const email = `${id}@example.com`;

  await env.DATABASE.prepare(
    "INSERT INTO customers (id, name, email, email_verified) VALUES (?, 'Alex', ?, 1)"
  )
    .bind(id, email)
    .run();

  return { id, email };
}

/** An Order of one Piece, paid for by an Account. */
async function orderOf(user: Awaited<ReturnType<typeof account>>) {
  const piece = await seedPiece(shop.payload);

  const order = await paidOrder(
    shop,
    { email: user.email, accountId: user.id },
    [piece.id]
  );

  return { order, piece };
}

describe("Orders a Customer sees", () => {
  beforeAll(async () => {
    shop = await openShop();
    await seedSettings(shop.payload);
  });

  it("gives an Account its own Orders and nobody else's", async () => {
    const mine = await account();
    const theirs = await account();
    const { order } = await orderOf(mine);
    await orderOf(theirs);

    const orders = await accountOrders(shop.payload, mine.id);

    expect(orders.map(({ orderNumber }) => orderNumber)).toStrictEqual([
      order.orderNumber,
    ]);
  });

  it("lists an Account's Orders with their Pieces and total", async () => {
    const mine = await account();
    const first = await orderOf(mine);
    shop.clock.advance(MINUTE);
    const second = await orderOf(mine);
    await orderOf(await account());

    await expect(
      accountOrderList(shop.payload, mine.id)
    ).resolves.toMatchObject(
      [second, first].map(({ order, piece }) => ({
        orderNumber: order.orderNumber,
        stateLabel: "Paid",
        pieces: [piece.title],
        total: { amount: order.total, currency: "EUR" },
      }))
    );
    await expect(
      accountOrderList(shop.payload, crypto.randomUUID())
    ).resolves.toStrictEqual([]);
  });

  it("keeps the invoice address on the Order, whatever the Account saves later", async () => {
    const mine = await account();
    const piece = await seedPiece(shop.payload);
    const invoiceAddress = { ...shipTo("FR"), name: "Studio Sample" };

    const started = await shop.commerce.startCheckout(
      { email: mine.email, accountId: mine.id },
      { pieces: [piece.id], shippingAddress: shipTo("DE"), invoiceAddress },
      "EUR"
    );

    assert(started.kind === "started");
    await shop.commerce.recordPayment(
      paidEvent(started.checkoutId, shop.stripe.sessions.at(-1)?.id ?? "")
    );
    await saveAccountAddress(
      shop.payload,
      mine.id,
      "invoiceAddress",
      shipTo("DE")
    );

    const [order] = await accountOrders(shop.payload, mine.id);

    expect(order?.shippingAddress).toMatchObject(shipTo("DE"));
    expect(order?.invoiceAddress).toMatchObject(invoiceAddress);
  });

  it("shows Orders over the API to Staff only", async () => {
    await orderOf(await account());

    await expect(
      shop.payload.find({ collection: "orders", overrideAccess: false })
    ).rejects.toThrow(/not allowed/u);
  });

  it("names a Piece taken back to Draft without linking to it", async () => {
    const piece = await seedPiece(shop.payload);
    const order = await paidOrder(shop, customer(), [piece.id]);

    await expect(orderView(shop.payload, order)).resolves.toMatchObject({
      lines: [{ title: piece.title, slug: piece.slug }],
    });

    await env.DATABASE.prepare("UPDATE pieces SET state = 'draft' WHERE id = ?")
      .bind(piece.id)
      .run();

    await expect(orderView(shop.payload, order)).resolves.toMatchObject({
      lines: [{ title: piece.title, slug: null }],
    });
  });
});
