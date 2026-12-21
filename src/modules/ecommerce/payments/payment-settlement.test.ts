import { runDurableObjectAlarm } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it, vi } from "vite-plus/test";

import { commerceDependencies } from "@/modules/ecommerce/commerce/runtime.server";
import {
  checkoutOf,
  customer,
  openShop,
  ordersFor,
  paidEvent,
  pieceState,
  seedPiece,
  seedSettings,
  startedCheckout,
} from "@/test/shop";
import type { Shop } from "@/test/shop";

let shop: Shop;

async function payment() {
  const who = customer();
  const piece = await seedPiece(shop.payload);
  const { checkoutId, session } = await startedCheckout(shop, who, [piece.id]);

  return { who, piece, event: paidEvent(checkoutId, session.id) };
}

async function expectSettled({
  who,
  piece,
  event,
}: Awaited<ReturnType<typeof payment>>) {
  const orders = await ordersFor(shop.payload, who.email);
  const checkout = await checkoutOf(shop.payload, event.checkoutId);

  const confirmations = shop.emails.filter(
    (message) =>
      message.kind === "order-confirmation" && message.to === who.email
  );

  expect(orders.map((order) => order.id)).toStrictEqual([checkout.order]);
  await expect(pieceState(shop.payload, piece.id)).resolves.toBe("sold");
  expect(shop.stripe.refunds).not.toContainEqual(
    expect.objectContaining({ paymentIntentId: event.paymentIntentId })
  );
  expect(confirmations).toHaveLength(1);

  const [message] = confirmations;

  if (message.kind !== "order-confirmation") {
    throw new Error("Missing confirmation");
  }

  const token = new URL(message.order.link).pathname.split("/").at(-1) ?? "";
  const linked = await shop.commerce.findOrderByLink(token);

  expect(linked).toMatchObject({
    id: orders[0].id,
    lines: [{ piece: piece.id }],
  });
}

describe("Payment settlement", () => {
  beforeAll(async () => {
    shop = await openShop();
    await seedSettings(shop.payload);
  });

  it.each([
    "INSERT ON orders",
    "INSERT ON orders_lines",
    "UPDATE OF order_id ON checkouts",
    "INSERT ON payment_events",
  ])("recovers after a failed %s", async (operation) => {
    const sale = await payment();
    await env.DATABASE.prepare(
      `CREATE TRIGGER interrupt_settlement BEFORE ${operation} BEGIN SELECT RAISE(ABORT, 'interrupted'); END`
    ).run();

    try {
      await expect(shop.commerce.recordPayment(sale.event)).rejects.toThrow(
        "Payment settlement interrupted"
      );
    } finally {
      await env.DATABASE.prepare("DROP TRIGGER interrupt_settlement").run();
    }

    await shop.commerce.recordPayment(sale.event);
    await expectSettled(sale);
  });

  it("marks paid Pieces Sold by release alarm and leaves Order creation to settlement", async () => {
    const sale = await payment();
    const { checkoutId } = sale.event;
    shop.faults.releasePieces = true;

    try {
      await expect(shop.commerce.recordPayment(sale.event)).rejects.toThrow(
        "Payment settlement interrupted"
      );
    } finally {
      shop.faults.releasePieces = false;
    }

    await expect(pieceState(shop.payload, sale.piece.id)).resolves.toBe("held");
    await expect(
      runDurableObjectAlarm(env.CHECKOUT_RELEASES.getByName(checkoutId))
    ).resolves.toBeTruthy();
    await expect(pieceState(shop.payload, sale.piece.id)).resolves.toBe("sold");
    await expect(ordersFor(shop.payload, sale.who.email)).resolves.toHaveLength(
      0
    );

    await runDurableObjectAlarm(env.PAYMENT_SETTLEMENTS.getByName(checkoutId));

    await expect(shop.commerce.recordPayment(sale.event)).resolves.toBe(
      "duplicate"
    );

    await expectSettled(sale);
  });

  it.each(["active", "completed"] as const)(
    "keeps a blocked %s sale pending until its ownership is reconciled",
    async (state) => {
      const sale = await payment();
      const { checkoutId } = sale.event;
      await shop.payload.update({
        collection: "checkouts",
        id: checkoutId,
        data: { state, releaseBlocked: true },
        overrideAccess: true,
      });

      await expect(shop.commerce.recordPayment(sale.event)).rejects.toThrow(
        "Payment settlement interrupted"
      );
      await expect(
        ordersFor(shop.payload, sale.who.email)
      ).resolves.toHaveLength(0);
      await expect(
        runDurableObjectAlarm(env.CHECKOUT_RELEASES.getByName(checkoutId))
      ).resolves.toBeFalsy();
      await expect(pieceState(shop.payload, sale.piece.id)).resolves.toBe(
        "held"
      );

      await shop.payload.update({
        collection: "checkouts",
        id: checkoutId,
        data: { releaseBlocked: false },
        overrideAccess: true,
      });

      await expect(
        runDurableObjectAlarm(env.PAYMENT_SETTLEMENTS.getByName(checkoutId))
      ).resolves.toBeTruthy();

      await expectSettled(sale);
    }
  );

  it("retries a failed confirmation from the alarm without another webhook", async () => {
    const sale = await payment();
    const { notifications } = await commerceDependencies();

    const send = vi
      .spyOn(notifications, "send")
      .mockRejectedValueOnce(new Error("Queue unavailable"));

    try {
      await expect(shop.commerce.recordPayment(sale.event)).rejects.toThrow(
        "Payment settlement interrupted"
      );
    } finally {
      send.mockRestore();
    }

    const settlements = env.PAYMENT_SETTLEMENTS;
    const stub = settlements.get(settlements.idFromName(sale.event.checkoutId));

    await expect(runDurableObjectAlarm(stub)).resolves.toBeTruthy();
    await expect(shop.commerce.recordPayment(sale.event)).resolves.toBe(
      "duplicate"
    );

    await expectSettled(sale);
  });

  it("serializes concurrent events for one payment intent", async () => {
    const sale = await payment();

    const outcomes = await Promise.all([
      shop.commerce.recordPayment(sale.event),
      shop.commerce.recordPayment({
        ...sale.event,
        id: `${sale.event.id}-second`,
      }),
    ]);

    expect(outcomes.toSorted()).toStrictEqual([
      "already-recorded",
      "order-created",
    ]);

    await expectSettled(sale);
  });
});
