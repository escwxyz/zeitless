import { beforeAll, beforeEach, describe, expect, it } from "vite-plus/test";

import { orderView } from "@/modules/ecommerce/orders/order-view.server";
import {
  customer,
  DAY,
  MINUTE,
  openShop,
  paidOrder,
  runCron,
  seedPiece,
  seedSettings,
} from "@/test/shop";
import type { Shop } from "@/test/shop";

import { orderFacts } from "./order-facts";

let shop: Shop;

async function twoPieces() {
  const pieces = [await seedPiece(shop.payload), await seedPiece(shop.payload)];

  const ids = pieces.map(({ id }) => id);
  const order = await paidOrder(shop, customer(), ids);

  return { ids, order, titles: pieces.map(({ title }) => title) };
}

async function factsOf(orderId: string) {
  const order = await shop.payload.findByID({
    collection: "orders",
    id: orderId,
    depth: 0,
    overrideAccess: true,
  });

  return orderFacts(await orderView(shop.payload, order, shop.clock.now()));
}

describe(orderFacts, () => {
  beforeAll(async () => {
    shop = await openShop();
    await seedSettings(shop.payload);
  });

  beforeEach(() => {
    shop.clock.set("2027-03-01T10:00:00.000Z");
  });

  it("sends a Customer who can still cancel to their private link", async () => {
    const { order } = await twoPieces();
    const facts = await factsOf(order.id);

    // 11:00 UTC, in the shop's time
    expect(facts).toMatch(
      /until 1 March 2027 at 12:00 CET, only with the private link/u
    );
    expect(facts).not.toContain("withdraw");
  });

  it("says what can be withdrawn from until when, and what was", async () => {
    const { ids, order, titles } = await twoPieces();
    shop.clock.advance(61 * MINUTE);
    await runCron(shop);

    const shipment = await shop.commerce.sendShipment(
      order.id,
      ids,
      "DHL",
      "1234"
    );

    await expect(factsOf(order.id)).resolves.toContain(
      `still withdraw from ${titles.join(", ")} on /account, until 14 days after the last delivery`
    );

    await shop.commerce.markShipmentDelivered(shipment.id);
    await shop.commerce.requestWithdrawal(order.id, {
      name: "Alex Example",
      pieces: [ids[0]],
    });

    const facts = await factsOf(order.id);

    expect(facts).toContain(
      `withdrew from ${titles[0]} on 1 March 2027; not refunded yet`
    );
    expect(facts).toContain(
      `still withdraw from ${titles[1]} on /account, until 15 March 2027`
    );

    shop.clock.advance(30 * DAY);

    await expect(factsOf(order.id)).resolves.toContain("too late to withdraw");
  });
});
