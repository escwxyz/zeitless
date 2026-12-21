import { env } from "cloudflare:workers";
import { beforeAll, beforeEach, describe, expect, it } from "vite-plus/test";

import {
  customer,
  DAY,
  MINUTE,
  openShop,
  ordersFor,
  paidOrder,
  pieceState,
  pieceStates,
  runCron,
  seedPiece,
  seedSettings,
} from "@/test/shop";
import type { Shop } from "@/test/shop";

let shop: Shop;

async function orderState(id: string) {
  const order = await shop.payload.findByID({
    collection: "orders",
    id,
    depth: 0,
    overrideAccess: true,
  });

  return order.state;
}

/** An Order that has been confirmed, shipped and delivered a day ago. */
async function deliveredOrder(pieces: string[]) {
  const order = await paidOrder(shop, customer(), pieces);
  shop.clock.advance(61 * MINUTE);
  await runCron(shop);
  await shop.commerce.shipOrder(order.id, "DHL", "1234");
  shop.clock.advance(DAY);

  return await shop.commerce.markDelivered(order.id);
}

/** Starts a cancellation that Stripe's refund interrupts: the Order is already Cancelled. */
async function interruptedCancellation(
  orderId: string,
  by: Parameters<Shop["commerce"]["cancelOrder"]>[1]
) {
  shop.stripe.failRefund = true;

  try {
    await expect(shop.commerce.cancelOrder(orderId, by)).rejects.toThrow(
      /refund failed/u
    );
  } finally {
    shop.stripe.failRefund = false;
  }
}

const cancellationEmails = (to: string) =>
  shop.emails.filter(
    (email) => email.kind === "order-cancelled" && email.to === to
  );

describe("Orders", () => {
  beforeAll(async () => {
    shop = await openShop();
    await seedSettings(shop.payload);
  });

  beforeEach(() => {
    shop.clock.set("2027-03-01T10:00:00.000Z");
  });

  describe("the Cancellation Window", () => {
    it("lets the Customer cancel inside it, for a full refund", async () => {
      const who = customer();
      const piece = await seedPiece(shop.payload);
      const order = await paidOrder(shop, who, [piece.id]);

      shop.clock.advance(59 * MINUTE + 59 * 1000);

      const cancelled = await shop.commerce.cancelOrder(order.id, {
        by: "customer",
      });

      expect(cancelled).toMatchObject({
        state: "cancelled",
        cancellation: { cancelledBy: "customer" },
      });
      // In full: no amount
      expect(shop.stripe.refunds).toContainEqual({
        paymentIntentId: order.stripe?.paymentIntentId,
        idempotencyKey: `cancel-${order.id}`,
      });
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe(
        "available"
      );
      expect(shop.emails.at(-1)).toMatchObject({
        kind: "order-cancelled",
        to: who.email,
      });
    });

    it("refuses the Customer one second after it closes", async () => {
      const piece = await seedPiece(shop.payload);
      const order = await paidOrder(shop, customer(), [piece.id]);

      shop.clock.advance(60 * MINUTE + 1000);

      await expect(
        shop.commerce.cancelOrder(order.id, { by: "customer" })
      ).rejects.toThrow(/Cancellation Window has closed/u);
      await expect(orderState(order.id)).resolves.toBe("paid");
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe("sold");
    });

    it("lets Staff cancel a Confirmed Order and retire a damaged Piece", async () => {
      const [fine, damaged] = [
        await seedPiece(shop.payload),
        await seedPiece(shop.payload),
      ];

      const order = await paidOrder(shop, customer(), [fine.id, damaged.id]);

      shop.clock.advance(61 * MINUTE);
      await runCron(shop);

      await expect(orderState(order.id)).resolves.toBe("confirmed");

      await shop.commerce.cancelOrder(order.id, {
        by: "staff",
        reason: "Found a tear while packing",
        outcomes: { [damaged.id]: "retired" },
      });

      await expect(
        pieceStates(shop.payload, [fine.id, damaged.id])
      ).resolves.toStrictEqual(["available", "retired"]);
    });
  });

  describe("a cancellation whose refund fails", () => {
    it("leaves the Order Cancelled with the Customer charged and its Pieces Sold", async () => {
      const who = customer();
      const piece = await seedPiece(shop.payload);
      const order = await paidOrder(shop, who, [piece.id]);

      await interruptedCancellation(order.id, { by: "customer" });

      await expect(orderState(order.id)).resolves.toBe("cancelled");
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe("sold");
      expect(cancellationEmails(who.email)).toHaveLength(0);

      // Finished here so later scheduled runs count only their own
      await shop.commerce.cancelOrder(order.id, { by: "customer" });
    });

    it("finishes when the Customer retries, even after the Window closes", async () => {
      const who = customer();
      const piece = await seedPiece(shop.payload);
      const order = await paidOrder(shop, who, [piece.id]);

      await interruptedCancellation(order.id, { by: "customer" });
      shop.clock.advance(61 * MINUTE);

      const cancelled = await shop.commerce.cancelOrder(order.id, {
        by: "customer",
      });

      expect(cancelled.cancellation).toMatchObject({
        cancelledBy: "customer",
        completedAt: shop.clock.now().toISOString(),
      });
      expect(
        shop.stripe.refunds.filter(
          ({ idempotencyKey }) => idempotencyKey === `cancel-${order.id}`
        )
      ).toHaveLength(1);
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe(
        "available"
      );
      expect(cancellationEmails(who.email)).toHaveLength(1);
    });

    it("is finished by the scheduled work, keeping Staff's choice for each Piece", async () => {
      const who = customer();

      const [fine, damaged] = [
        await seedPiece(shop.payload),
        await seedPiece(shop.payload),
      ];

      const order = await paidOrder(shop, who, [fine.id, damaged.id]);

      await interruptedCancellation(order.id, {
        by: "staff",
        reason: "Found a tear while packing",
        outcomes: { [damaged.id]: "retired" },
      });

      // Not while the request that started it may still be finishing
      const early = await shop.commerce.runScheduledWork();

      expect(early.cancellationsResumed).toBe(0);

      shop.clock.advance(3 * MINUTE);
      const first = await shop.commerce.runScheduledWork();
      const second = await shop.commerce.runScheduledWork();

      expect(first.cancellationsResumed).toBe(1);
      expect(second.cancellationsResumed).toBe(0);
      await expect(
        pieceStates(shop.payload, [fine.id, damaged.id])
      ).resolves.toStrictEqual(["available", "retired"]);
      expect(cancellationEmails(who.email)).toHaveLength(1);
    });

    it("refuses a second cancellation once one is complete", async () => {
      const who = customer();
      const piece = await seedPiece(shop.payload);
      const order = await paidOrder(shop, who, [piece.id]);

      await shop.commerce.cancelOrder(order.id, { by: "customer" });

      await expect(
        shop.commerce.cancelOrder(order.id, { by: "staff" })
      ).rejects.toThrow(/can no longer be cancelled/u);
      expect(cancellationEmails(who.email)).toHaveLength(1);
    });

    it("never puts back on sale a Piece another Order has bought since", async () => {
      const piece = await seedPiece(shop.payload);
      const first = await paidOrder(shop, customer(), [piece.id]);

      await shop.commerce.cancelOrder(first.id, { by: "customer" });

      // As if it stopped after releasing the Piece, before recording that it had finished
      await shop.payload.update({
        collection: "orders",
        id: first.id,
        data: { cancellation: { completedAt: null } },
        overrideAccess: true,
      });

      const second = await paidOrder(shop, customer(), [piece.id]);
      shop.clock.advance(3 * MINUTE);
      await shop.commerce.runScheduledWork();

      await expect(pieceState(shop.payload, piece.id)).resolves.toBe("sold");

      // Leaves no Paid Order behind for the scheduled-work counts below
      await shop.commerce.cancelOrder(second.id, { by: "staff" });
    });
  });

  describe("an Order's life", () => {
    it("counts a due Order once across scheduled runs", async () => {
      const piece = await seedPiece(shop.payload);
      const order = await paidOrder(shop, customer(), [piece.id]);

      shop.clock.advance(60 * MINUTE);
      const first = await shop.commerce.runScheduledWork();
      const retry = await shop.commerce.runScheduledWork();

      expect(first.ordersConfirmed).toBe(1);
      expect(retry.ordersConfirmed).toBe(0);
      await expect(orderState(order.id)).resolves.toBe("confirmed");
    });

    it("stays Paid until its Cancellation Window closes, then is Confirmed", async () => {
      const piece = await seedPiece(shop.payload);
      const order = await paidOrder(shop, customer(), [piece.id]);

      // Staff can't ship inside the Cancellation Window
      await expect(
        shop.commerce.shipOrder(order.id, "DHL", "00340434")
      ).rejects.toThrow(/Confirmed/u);

      shop.clock.advance(59 * MINUTE);
      await runCron(shop);

      await expect(orderState(order.id)).resolves.toBe("paid");

      shop.clock.advance(MINUTE);
      await runCron(shop);

      await expect(orderState(order.id)).resolves.toBe("confirmed");
    });

    it("is Shipped with a tracking link and then Delivered", async () => {
      const who = customer();

      const piece = await seedPiece(shop.payload);

      const order = await paidOrder(shop, who, [piece.id]);

      shop.clock.advance(60 * MINUTE);
      await runCron(shop);

      const shipped = await shop.commerce.shipOrder(
        order.id,
        "DHL",
        "00340434"
      );

      expect(shipped).toMatchObject({
        state: "shipped",
        shipment: { carrier: "DHL", trackingNumber: "00340434" },
      });
      expect(shop.emails.at(-1)).toMatchObject({
        kind: "order-shipped",
        to: who.email,
        trackingUrl: expect.stringContaining("00340434"),
      });

      shop.clock.advance(2 * DAY);
      const delivered = await shop.commerce.markDelivered(order.id);

      expect(delivered).toMatchObject({
        state: "delivered",
        shipment: { deliveredAt: shop.clock.now().toISOString() },
      });
      // A Delivered Order is no longer cancellable, by anyone
      await expect(
        shop.commerce.cancelOrder(order.id, { by: "staff" })
      ).rejects.toThrow(/can no longer be cancelled/u);
    });
  });

  describe("Withdrawals", () => {
    it("keeps resold Pieces Sold when Staff retry an interrupted Withdrawal", async () => {
      const first = await seedPiece(shop.payload);
      const second = await seedPiece(shop.payload);
      const ids = [first.id, second.id];
      const original = await deliveredOrder(ids);

      const withdrawal = await shop.payload.create({
        collection: "withdrawals",
        data: {
          order: original.id,
          notifiedAt: shop.clock.now().toISOString(),
          pieces: ids.map((piece) => ({ piece, outcome: "available" })),
        },
        overrideAccess: true,
      });

      const receive = async () =>
        await shop.payload.update({
          collection: "withdrawals",
          id: withdrawal.id,
          data: { receivedAt: shop.clock.now().toISOString() },
          overrideAccess: true,
        });

      await env.DATABASE.prepare(
        "CREATE TRIGGER interrupt_withdrawal BEFORE UPDATE ON withdrawals WHEN NEW.refunded_at IS NOT NULL BEGIN SELECT RAISE(ABORT, 'interrupted'); END"
      ).run();

      try {
        await expect(receive()).rejects.toThrow(/interrupted|failed query/iu);
      } finally {
        await env.DATABASE.prepare("DROP TRIGGER interrupt_withdrawal").run();
      }

      await expect(pieceStates(shop.payload, ids)).resolves.toStrictEqual([
        "available",
        "available",
      ]);

      await paidOrder(shop, customer(), ids);

      const retry = await shop.payload.update({
        collection: "withdrawals",
        id: withdrawal.id,
        data: {
          pieces: [
            { piece: first.id, outcome: "available" },
            { piece: second.id, outcome: "retired" },
          ],
        },
        overrideAccess: true,
      });

      expect(retry.refundedAt).toBe(shop.clock.now().toISOString());
      await expect(pieceStates(shop.payload, ids)).resolves.toStrictEqual([
        "sold",
        "sold",
      ]);
    });

    it("applies cancellation outcomes to Pieces resold after a Withdrawal", async () => {
      const available = await seedPiece(shop.payload);
      const retired = await seedPiece(shop.payload);
      const ids = [available.id, retired.id];
      const original = await deliveredOrder(ids);

      await shop.commerce.recordWithdrawal(original.id, {
        pieces: [
          { piece: available.id, outcome: "available" },
          { piece: retired.id, outcome: "available" },
        ],
      });

      const resale = await paidOrder(shop, customer(), ids);
      await shop.commerce.cancelOrder(resale.id, {
        by: "staff",
        outcomes: { [retired.id]: "retired" },
      });

      await expect(pieceStates(shop.payload, ids)).resolves.toStrictEqual([
        "available",
        "retired",
      ]);
    });

    it("refunds the returned Pieces less the deduction, and sends each where Staff decide", async () => {
      const [kept, resellable, worn] = [
        await seedPiece(shop.payload, { price: 10_000 }),
        await seedPiece(shop.payload, { price: 6000 }),
        await seedPiece(shop.payload, { price: 4000 }),
      ];

      const order = await deliveredOrder([kept.id, resellable.id, worn.id]);
      shop.clock.advance(5 * DAY);

      const withdrawal = await shop.commerce.recordWithdrawal(order.id, {
        pieces: [
          { piece: resellable.id, outcome: "available" },
          { piece: worn.id, outcome: "retired" },
        ],
        deduction: 1500,
      });

      expect(withdrawal).toMatchObject({
        refundAmount: 8500,
        refundedAt: shop.clock.now().toISOString(),
      });
      expect(shop.stripe.refunds.at(-1)).toMatchObject({
        paymentIntentId: order.stripe?.paymentIntentId,
        amount: 8500,
      });
      await expect(
        pieceStates(shop.payload, [kept.id, resellable.id, worn.id])
      ).resolves.toStrictEqual(["sold", "available", "retired"]);
      expect(shop.emails.at(-1)).toMatchObject({ kind: "withdrawal-recorded" });
    });

    it("refunds the Shipping Rate too when every Piece comes back", async () => {
      const piece = await seedPiece(shop.payload, { price: 5000 });
      const order = await deliveredOrder([piece.id]);

      const withdrawal = await shop.commerce.recordWithdrawal(order.id, {
        pieces: [{ piece: piece.id, outcome: "available" }],
      });

      expect(withdrawal.refundAmount).toBe(5500);

      const refunds = shop.stripe.refunds.length;
      const emails = shop.emails.length;
      await shop.commerce.settleWithdrawal(withdrawal.id);

      expect(shop.stripe.refunds).toHaveLength(refunds);
      expect(shop.emails).toHaveLength(emails);
    });

    it("refuses a Withdrawal more than 14 days after delivery", async () => {
      const piece = await seedPiece(shop.payload);
      const order = await deliveredOrder([piece.id]);
      shop.clock.advance(15 * DAY);

      await expect(
        shop.commerce.recordWithdrawal(order.id, {
          pieces: [{ piece: piece.id, outcome: "available" }],
        })
      ).rejects.toThrow(/14 days/u);
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe("sold");
    });
  });

  describe("Staff in the admin", () => {
    it("ship an Order by saving its carrier and tracking number", async () => {
      const who = customer();
      const piece = await seedPiece(shop.payload);
      const order = await paidOrder(shop, who, [piece.id]);
      shop.clock.advance(61 * MINUTE);
      await runCron(shop);

      await shop.payload.update({
        collection: "orders",
        id: order.id,
        data: { shipment: { carrier: "DPD", trackingNumber: "0152" } },
        overrideAccess: true,
      });

      await expect(orderState(order.id)).resolves.toBe("shipped");
      expect(shop.emails.at(-1)).toMatchObject({
        kind: "order-shipped",
        to: who.email,
        trackingNumber: "0152",
      });
    });

    it("settle a Withdrawal once they enter when its Pieces came back", async () => {
      const piece = await seedPiece(shop.payload, { price: 5000 });
      const order = await deliveredOrder([piece.id]);

      const notified = await shop.payload.create({
        collection: "withdrawals",
        data: {
          order: order.id,
          notifiedAt: shop.clock.now().toISOString(),
          pieces: [{ piece: piece.id, outcome: "retired" }],
        },
        overrideAccess: true,
      });

      expect(notified.refundedAt ?? null).toBeNull();

      shop.clock.advance(3 * DAY);

      const received = await shop.payload.update({
        collection: "withdrawals",
        id: notified.id,
        data: { receivedAt: shop.clock.now().toISOString() },
        overrideAccess: true,
      });

      expect(received).toMatchObject({ refundAmount: 5500 });
      expect(shop.stripe.refunds.at(-1)).toMatchObject({ amount: 5500 });
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe("retired");
    });
  });

  describe("Accounts", () => {
    it("attaches a Guest's Orders to the Account they sign up with", async () => {
      const who = customer();

      const pieces = await Promise.all(
        [1, 2, 3].map(async () => await seedPiece(shop.payload))
      );

      await paidOrder(shop, who, [pieces[0].id]);
      await paidOrder(shop, who, [pieces[1].id]);
      await paidOrder(shop, customer(), [pieces[2].id]);

      const account = await shop.payload.create({
        collection: "users",
        data: {
          name: "Guest",
          email: who.email.toUpperCase(),
          emailVerified: true,
          role: "customer",
        },
        overrideAccess: true,
      });

      await expect(
        shop.commerce.attachGuestOrders(who.email.toUpperCase(), account.id)
      ).resolves.toBe(2);

      const orders = await ordersFor(shop.payload, who.email);

      expect(orders.map(({ account: owner }) => owner)).toStrictEqual([
        account.id,
        account.id,
      ]);
    });

    it("finds a Guest's Order by the private link in its confirmation", async () => {
      const who = customer();

      const piece = await seedPiece(shop.payload);

      const order = await paidOrder(shop, who, [piece.id]);

      const confirmation = shop.emails.findLast(
        (email) => email.kind === "order-confirmation" && email.to === who.email
      );

      const link =
        confirmation?.kind === "order-confirmation"
          ? confirmation.order.link
          : "";

      const [, token = ""] = link.split("/orders/");
      const found = await shop.commerce.findOrderByLink(token);

      expect(found?.id).toBe(order.id);
      await expect(
        shop.commerce.findOrderByLink(`${token}x`)
      ).resolves.toBeNull();
    });
  });
});
