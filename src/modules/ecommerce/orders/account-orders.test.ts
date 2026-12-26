import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vite-plus/test";

import {
  customer,
  openShop,
  paidOrder,
  seedPiece,
  seedSettings,
} from "@/test/shop";
import type { Shop } from "@/test/shop";

import { accountOrders } from "./account-orders.server";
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
