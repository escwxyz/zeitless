import { beforeAll, beforeEach, describe, expect, it } from "vite-plus/test";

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

import { orderView } from "./order-view.server";

let shop: Shop;

const STAFF = "hello@example.com";
const NAME = "Alex Example";

/** An Order with this many Pieces, past its Cancellation Window. */
async function confirmedOrder(count = 1) {
  const who = customer();

  const pieces = await Promise.all(
    Array.from({ length: count }, async () => await seedPiece(shop.payload))
  );

  const ids = pieces.map(({ id }) => id);
  const order = await paidOrder(shop, who, ids);
  shop.clock.advance(61 * MINUTE);
  await runCron(shop);

  return { ids, order, pieces, who };
}

async function shippedOrder(count = 1) {
  const confirmed = await confirmedOrder(count);

  const shipment = await shop.commerce.sendShipment(
    confirmed.order.id,
    confirmed.ids,
    "DHL",
    "1234"
  );

  return { ...confirmed, shipment };
}

async function deliveredOrder(count = 1) {
  const shipped = await shippedOrder(count);
  await shop.commerce.markShipmentDelivered(shipped.shipment.id);

  return shipped;
}

const withdraw = async (orderId: string, pieces: string[]) =>
  await shop.commerce.requestWithdrawal(orderId, { name: NAME, pieces });

const emailsAbout = (orderNumber: string) =>
  shop.emails.filter(
    (email) =>
      (email.kind === "withdrawal-received" ||
        email.kind === "staff-withdrawal") &&
      email.orderNumber === orderNumber
  );

/** The Order's page as its Customer sees it now. */
async function viewOf(orderId: string) {
  const order = await shop.payload.findByID({
    collection: "orders",
    id: orderId,
    depth: 0,
    overrideAccess: true,
  });

  const { withdrawal } = await orderView(shop.payload, order, shop.clock.now());

  return withdrawal;
}

describe("Withdrawals sent on the website", () => {
  beforeAll(async () => {
    shop = await openShop();
    await seedSettings(shop.payload);
    await shop.payload.updateGlobal({
      slug: "site-settings",
      data: { contactEmail: STAFF },
      overrideAccess: true,
    });
  });

  beforeEach(() => {
    shop.clock.set("2027-03-01T10:00:00.000Z");
  });

  it("records it, proves it to the Customer and tells Staff", async () => {
    const { ids, order, pieces, who } = await deliveredOrder(2);
    const refunds = shop.stripe.refunds.length;
    shop.clock.advance(3 * DAY);

    const withdrawal = await withdraw(order.id, [ids[0]]);
    const receivedAt = shop.clock.now().toISOString();

    expect(withdrawal).toMatchObject({
      customerName: NAME,
      notifiedAt: receivedAt,
    });

    const statement = {
      orderNumber: order.orderNumber,
      customerName: NAME,
      pieces: [pieces[0].title],
      receivedAt,
    };

    expect(emailsAbout(order.orderNumber)).toMatchObject([
      { kind: "withdrawal-received", to: who.email, ...statement },
      { kind: "staff-withdrawal", to: STAFF, sent: true, ...statement },
    ]);
    // Staff refund it once the Pieces are back
    expect(shop.stripe.refunds).toHaveLength(refunds);
    await expect(viewOf(order.id)).resolves.toMatchObject({
      problem: null,
      pieces: [{ id: ids[1] }],
      made: [{ pieces: [pieces[0].title], refunded: false }],
    });
  });

  it("is refunded once Staff enter when the Pieces came back", async () => {
    const { ids, order } = await deliveredOrder();
    const { id } = await withdraw(order.id, ids);
    shop.clock.advance(5 * DAY);

    await expect(
      shop.payload.update({
        collection: "withdrawals",
        id,
        data: { receivedAt: shop.clock.now().toISOString() },
        overrideAccess: true,
      })
    ).resolves.toMatchObject({ refundAmount: 9000 });
    await expect(viewOf(order.id)).resolves.toMatchObject({
      made: [{ refunded: true }],
    });
  });

  it("refunds the shipping once when two are settled at the same time", async () => {
    const { ids, order } = await deliveredOrder(2);

    const sent = [
      await withdraw(order.id, [ids[0]]),
      await withdraw(order.id, [ids[1]]),
    ];

    const settled = await Promise.all(
      sent.map(
        async ({ id }) =>
          await shop.payload.update({
            collection: "withdrawals",
            id,
            data: { receivedAt: shop.clock.now().toISOString() },
            overrideAccess: true,
          })
      )
    );

    // 8500 for each Piece, and 500 for the shipping
    expect(
      new Set(settled.map(({ refundAmount }) => refundAmount))
    ).toStrictEqual(new Set([8500, 9000]));
  });

  it.each(["withdrawal-received", "staff-withdrawal"] as const)(
    "sends both emails later when %s can't be queued",
    async (kind) => {
      const { ids, order } = await confirmedOrder();
      shop.faults.email = kind;

      try {
        await expect(withdraw(order.id, ids)).resolves.toMatchObject({
          customerName: NAME,
        });

        // Sending it again meets the same failure
        await withdraw(order.id, ids);
      } finally {
        shop.faults.email = null;
      }

      const before = emailsAbout(order.orderNumber).map((email) => email.kind);

      expect(before).not.toContain(kind);

      shop.clock.advance(3 * MINUTE);
      await runCron(shop);

      const after = emailsAbout(order.orderNumber).slice(before.length);

      expect(after.map((email) => email.kind).toSorted()).toStrictEqual([
        "staff-withdrawal",
        "withdrawal-received",
      ]);

      await runCron(shop);

      expect(emailsAbout(order.orderNumber)).toHaveLength(
        before.length + after.length
      );
    }
  );

  it("only confirms again when the same one is sent twice", async () => {
    const { ids, order } = await deliveredOrder(2);
    const first = await withdraw(order.id, ids);
    const second = await withdraw(order.id, ids.toReversed());

    expect(second.id).toBe(first.id);
    expect(
      emailsAbout(order.orderNumber).map(({ kind }) => kind)
    ).toStrictEqual([
      "withdrawal-received",
      "staff-withdrawal",
      "withdrawal-received",
    ]);
  });

  it("refuses a Piece already withdrawn from, and one of another Order", async () => {
    const { ids, order } = await deliveredOrder(2);
    const other = await deliveredOrder();
    await withdraw(order.id, [ids[0]]);

    await expect(withdraw(order.id, ids)).rejects.toThrow(/already withdrawn/u);
    await expect(withdraw(order.id, other.ids)).rejects.toThrow(
      /Piece of this Order/u
    );
    await expect(withdraw(order.id, [])).rejects.toThrow(/at least one/u);
  });

  it("is possible before delivery, but not while the Customer can cancel", async () => {
    const piece = await seedPiece(shop.payload);
    const paid = await paidOrder(shop, customer(), [piece.id]);
    shop.clock.advance(30 * MINUTE);

    await expect(withdraw(paid.id, [piece.id])).rejects.toThrow(
      /In 30 minutes you can withdraw/u
    );

    const shipped = await shippedOrder();
    // Staff may not have marked it Delivered yet
    shop.clock.advance(40 * DAY);

    await expect(
      withdraw(shipped.order.id, shipped.ids)
    ).resolves.toMatchObject({ customerName: NAME });
  });

  it("stops an Order that hasn't left with a Cancellation, not a return", async () => {
    const { ids, order } = await confirmedOrder();
    const { id } = await withdraw(order.id, ids);

    expect(emailsAbout(order.orderNumber).at(-1)).toMatchObject({
      sent: false,
    });
    await expect(
      shop.payload.update({
        collection: "withdrawals",
        id,
        data: { receivedAt: shop.clock.now().toISOString() },
        overrideAccess: true,
      })
    ).rejects.toThrow(/invalid/u);

    await shop.commerce.cancelOrder(order.id, { by: "staff" });

    await expect(viewOf(order.id)).resolves.toMatchObject({
      problem: expect.stringMatching(/cancelled and refunded/u),
    });
  });

  it("is accepted until the next working day after the 14 days", async () => {
    // 14 days later is Good Friday 2027, so the period runs until Tuesday 30 March
    shop.clock.set("2027-03-12T06:00:00.000Z");
    const { ids, order } = await deliveredOrder(2);

    shop.clock.set("2027-03-30T21:59:00.000Z");

    await expect(withdraw(order.id, [ids[0]])).resolves.toMatchObject({
      customerName: NAME,
    });

    shop.clock.set("2027-04-01T10:00:00.000Z");

    await expect(withdraw(order.id, [ids[1]])).rejects.toThrow(
      /14 days to withdraw from this Order are over/u
    );
  });

  it("finds an Order by its number only for its own email address or Account", async () => {
    const { order, who } = await confirmedOrder();

    const find = shop.commerce.findOrderByNumber;

    await expect(
      find(` ${order.orderNumber.toLowerCase()} `, {
        email: who.email.toUpperCase(),
      })
    ).resolves.toMatchObject({ id: order.id });
    await expect(
      find(order.orderNumber, { email: customer().email })
    ).resolves.toBeNull();
    await expect(
      find(order.orderNumber, { accountId: crypto.randomUUID() })
    ).resolves.toBeNull();
  });
});
