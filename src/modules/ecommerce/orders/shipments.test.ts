import { beforeAll, beforeEach, describe, expect, it } from "vite-plus/test";

import { relationId } from "@/lib/relations";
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

/** Seeds Pieces and buys them in one Order whose Cancellation Window has closed. */
async function confirmedOrder(count: number, who = customer()) {
  const pieces = await Promise.all(
    Array.from({ length: count }, async () => await seedPiece(shop.payload))
  );

  const ids = pieces.map(({ id }) => id);
  const order = await paidOrder(shop, who, ids);
  shop.clock.advance(61 * MINUTE);
  await runCron(shop);

  return { order, pieces: ids, who };
}

describe("Shipments", () => {
  beforeAll(async () => {
    shop = await openShop();
    await seedSettings(shop.payload);
  });

  beforeEach(() => {
    shop.clock.set("2027-03-01T10:00:00.000Z");
  });

  it("ships an Order once every Piece is in a sent Shipment", async () => {
    const {
      order,
      pieces: [a, b, c],
    } = await confirmedOrder(3);

    await shop.commerce.sendShipment(order.id, [a, b], "DHL", "0001");

    await expect(orderState(order.id)).resolves.toBe("confirmed");

    await shop.commerce.sendShipment(order.id, [c], "DPD", "0002");

    await expect(orderState(order.id)).resolves.toBe("shipped");

    // Splitting the Order never costs the Customer another Shipping Rate
    const shipped = await shop.payload.findByID({
      collection: "orders",
      id: order.id,
      depth: 0,
      overrideAccess: true,
    });

    expect(shipped).toMatchObject({
      shippingAmount: order.shippingAmount,
      total: order.total,
    });
  });

  it("refuses a Piece already shipped, a Piece of another Order and an empty Shipment", async () => {
    const {
      order,
      pieces: [a, b],
    } = await confirmedOrder(2);

    const other = await confirmedOrder(1);
    await shop.commerce.sendShipment(order.id, [a], "DHL", "0003");

    await expect(
      shop.commerce.sendShipment(order.id, [a, b], "DHL", "0004")
    ).rejects.toThrow(/already in another Shipment/u);
    await expect(
      shop.commerce.sendShipment(order.id, [other.pieces[0]], "DHL", "0005")
    ).rejects.toThrow(/not in this Order/u);
    await expect(
      shop.commerce.sendShipment(order.id, [], "DHL", "0006")
    ).rejects.toThrow(/at least one Piece/u);

    const { totalDocs } = await shop.payload.count({
      collection: "shipments",
      where: { order: { equals: order.id } },
      overrideAccess: true,
    });

    expect(totalDocs).toBe(1);
    await expect(orderState(order.id)).resolves.toBe("confirmed");
  });

  it("refuses a Paid Order inside its Cancellation Window", async () => {
    const piece = await seedPiece(shop.payload);
    const order = await paidOrder(shop, customer(), [piece.id]);

    await expect(
      shop.commerce.sendShipment(order.id, [piece.id], "DHL", "0007")
    ).rejects.toThrow(/Cancellation Window/u);
    await expect(orderState(order.id)).resolves.toBe("paid");
  });

  it("sends exactly one of two Shipments racing for the same Piece", async () => {
    const {
      order,
      pieces: [a, b],
    } = await confirmedOrder(2);

    const results = await Promise.allSettled([
      shop.commerce.sendShipment(order.id, [a], "DHL", "0008"),
      shop.commerce.sendShipment(order.id, [a, b], "DHL", "0009"),
    ]);

    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(
      1
    );

    const { totalDocs } = await shop.payload.count({
      collection: "shipments",
      where: { order: { equals: order.id } },
      overrideAccess: true,
    });

    expect(totalDocs).toBe(1);
  });

  it("delivers an Order once its last Shipment arrives", async () => {
    const {
      order,
      pieces: [a, b],
    } = await confirmedOrder(2);

    const first = await shop.commerce.sendShipment(
      order.id,
      [a],
      "DHL",
      "0010"
    );

    // A Shipment can arrive before the rest of the Order has left
    shop.clock.advance(DAY);
    const arrived = await shop.commerce.markShipmentDelivered(first.id);

    expect(arrived.deliveredAt).toBe(shop.clock.now().toISOString());
    await expect(orderState(order.id)).resolves.toBe("confirmed");

    const second = await shop.commerce.sendShipment(
      order.id,
      [b],
      "DHL",
      "0011"
    );

    await expect(orderState(order.id)).resolves.toBe("shipped");

    shop.clock.advance(DAY);
    await shop.commerce.markShipmentDelivered(second.id);

    await expect(orderState(order.id)).resolves.toBe("delivered");
    await expect(
      shop.commerce.markShipmentDelivered(second.id)
    ).rejects.toThrow(/already been delivered/u);
  });

  it("emails each Shipment with its own Pieces, and again when Staff correct its tracking", async () => {
    const who = customer();

    const {
      order,
      pieces: [a, b],
    } = await confirmedOrder(2, who);

    const titles = async (id: string) => {
      const piece = await shop.payload.findByID({
        collection: "pieces",
        id,
        depth: 0,
        overrideAccess: true,
      });

      return piece.title;
    };

    const first = await shop.commerce.sendShipment(
      order.id,
      [a],
      "DHL",
      "0012"
    );

    expect(shop.emails.at(-1)).toMatchObject({
      kind: "order-shipped",
      to: who.email,
      pieces: [await titles(a)],
      trackingNumber: "0012",
      moreToFollow: true,
    });

    await shop.commerce.sendShipment(order.id, [b], "DPD", "0013");

    expect(shop.emails.at(-1)).toMatchObject({
      pieces: [await titles(b)],
      carrier: "DPD",
      moreToFollow: false,
    });

    shop.clock.advance(MINUTE);

    const corrected = await shop.commerce.correctShipment(
      first.id,
      "DHL",
      "0012X"
    );

    expect(corrected).toMatchObject({
      trackingNumber: "0012X",
      sentAt: first.sentAt,
    });
    expect(shop.emails.at(-1)).toMatchObject({
      kind: "order-shipped",
      pieces: [await titles(a)],
      trackingNumber: "0012X",
      trackingUrl: expect.stringContaining("0012X"),
    });
  });

  it("stops Staff cancelling an Order once one of its Shipments is sent", async () => {
    const {
      order,
      pieces: [a],
    } = await confirmedOrder(2);

    await shop.commerce.sendShipment(order.id, [a], "DHL", "0014");

    await expect(
      shop.commerce.cancelOrder(order.id, { by: "staff" })
    ).rejects.toThrow(/already been sent/u);
    await expect(orderState(order.id)).resolves.toBe("confirmed");
  });

  it("counts the 14 days to withdraw from the last Shipment's delivery", async () => {
    const {
      order,
      pieces: [a, b],
    } = await confirmedOrder(2);

    const first = await shop.commerce.sendShipment(
      order.id,
      [a],
      "DHL",
      "0015"
    );

    await shop.commerce.markShipmentDelivered(first.id);

    shop.clock.advance(10 * DAY);

    const second = await shop.commerce.sendShipment(
      order.id,
      [b],
      "DHL",
      "0016"
    );

    await shop.commerce.markShipmentDelivered(second.id);

    // 15 days after the first Shipment arrived, 5 after the last
    shop.clock.advance(5 * DAY);

    await expect(
      shop.commerce.recordWithdrawal(order.id, {
        pieces: [{ piece: a, outcome: "available" }],
      })
    ).resolves.toMatchObject({ refundAmount: 8500 });

    shop.clock.advance(15 * DAY);

    await expect(
      shop.commerce.recordWithdrawal(order.id, {
        pieces: [{ piece: b, outcome: "available" }],
      })
    ).rejects.toThrow(/14 days/u);
  });

  describe("Staff in the admin", () => {
    it("send a Shipment by creating it, and correct its tracking number", async () => {
      const who = customer();

      const {
        order,
        pieces: [a, b],
      } = await confirmedOrder(2, who);

      const created = await shop.payload.create({
        collection: "shipments",
        data: {
          order: order.id,
          pieces: [a, b],
          carrier: "DHL",
          trackingNumber: "0152",
        },
        overrideAccess: true,
      });

      expect(created.sentAt).toBe(shop.clock.now().toISOString());
      await expect(orderState(order.id)).resolves.toBe("shipped");
      expect(shop.emails.at(-1)).toMatchObject({
        kind: "order-shipped",
        to: who.email,
        trackingNumber: "0152",
      });

      await shop.payload.update({
        collection: "shipments",
        id: created.id,
        data: { trackingNumber: "0153" },
        overrideAccess: true,
      });

      expect(shop.emails.at(-1)).toMatchObject({
        kind: "order-shipped",
        trackingNumber: "0153",
      });
    });

    it("see which of an Order's Pieces are still to send", async () => {
      const {
        order,
        pieces: [a, b, c],
      } = await confirmedOrder(3);

      await shop.commerce.sendShipment(order.id, [b], "DHL", "0156");

      const read = await shop.payload.findByID({
        collection: "orders",
        id: order.id,
        depth: 0,
        overrideAccess: true,
      });

      const toSend = (read.piecesToSend ?? []).map(
        (piece) => relationId(piece) ?? ""
      );

      expect(toSend.toSorted((x, y) => x.localeCompare(y))).toStrictEqual(
        [a, c].toSorted((x, y) => x.localeCompare(y))
      );
    });

    it("are told why a Shipment can't be created", async () => {
      const {
        order,
        pieces: [a],
      } = await confirmedOrder(1);

      await shop.commerce.sendShipment(order.id, [a], "DHL", "0154");

      await expect(
        shop.payload.create({
          collection: "shipments",
          data: {
            order: order.id,
            pieces: [a],
            carrier: "DHL",
            trackingNumber: "0155",
          },
          overrideAccess: true,
        })
      ).rejects.toMatchObject({
        data: {
          errors: [
            {
              path: "order",
              message: expect.stringMatching(/Pieces left to send/u),
            },
          ],
        },
      });
    });
  });

  it("lets an Admin delete a shipped Order, and nobody else", async () => {
    const { order, pieces } = await confirmedOrder(1);
    await shop.commerce.sendShipment(order.id, pieces, "DHL", "0100");

    const staff = async (role: "admin" | "editor") =>
      await shop.payload.create({
        collection: "users",
        data: {
          name: role,
          email: `${role}-deletes@example.com`,
          password: "correct horse battery",
          role,
        },
        overrideAccess: true,
      });

    // The first Staff member is always an Admin
    const admin = await staff("admin");
    const editor = await staff("editor");

    const deleteAs = async (user: typeof admin) =>
      await shop.payload.delete({
        collection: "orders",
        id: order.id,
        overrideAccess: false,
        user,
      });

    await expect(deleteAs(editor)).rejects.toThrow(/not allowed/iu);
    await expect(deleteAs(admin)).resolves.toMatchObject({ id: order.id });

    const left = await shop.payload.count({
      collection: "shipments",
      where: { trackingNumber: { equals: "0100" } },
      overrideAccess: true,
    });

    expect(left.totalDocs).toBe(0);
  });
});
