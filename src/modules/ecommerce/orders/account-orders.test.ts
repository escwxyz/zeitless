import { env } from "cloudflare:workers";
import type { AuthenticatedUser } from "payload";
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
async function account(role: "customer" | "admin"): Promise<AuthenticatedUser> {
  const id = crypto.randomUUID();

  await env.DATABASE.prepare(
    "INSERT INTO users (id, name, email, email_verified, role) VALUES (?, 'Alex', ?, 1, ?)"
  )
    .bind(id, `${id}@example.com`, role)
    .run();

  const user = await shop.payload.findByID({
    collection: "users",
    id,
    depth: 0,
    overrideAccess: true,
  });

  return { ...user, collection: "users" };
}

/** An Order of one Piece, paid for by an Account. */
async function orderOf(user: AuthenticatedUser) {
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
    const mine = await account("customer");
    const theirs = await account("customer");
    const { order } = await orderOf(mine);
    await orderOf(theirs);

    const orders = await accountOrders(shop.payload, mine);

    expect(orders.map(({ orderNumber }) => orderNumber)).toStrictEqual([
      order.orderNumber,
    ]);
  });

  it("does not show Staff every Order on their own Account page", async () => {
    const staff = await account("admin");
    await orderOf(await account("customer"));

    await expect(accountOrders(shop.payload, staff)).resolves.toStrictEqual([]);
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
