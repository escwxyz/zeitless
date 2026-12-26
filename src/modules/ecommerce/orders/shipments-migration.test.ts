import { env } from "cloudflare:workers";
import { createPayloadRequest } from "payload";
import { describe, expect, it } from "vite-plus/test";

import { relationId } from "@/lib/relations";
import * as shipments from "@/migrations/20261222_191931_shipments";
import * as versions from "@/migrations/20261226_154249_disable_versions";
import {
  customer,
  MINUTE,
  openShop,
  paidOrder,
  runCron,
  seedPiece,
  seedSettings,
} from "@/test/shop";

/** Sets an Order's state and its single Shipment, as stored before Shipments. */
const oldShipment = (
  id: string,
  state: string,
  tracking: string,
  deliveredAt: string | null
) =>
  env.DATABASE.prepare(
    `UPDATE orders SET state = ?, shipment_carrier = 'DHL',
       shipment_tracking_number = ?, shipment_shipped_at = '2027-03-02T09:00:00.000Z',
       shipment_delivered_at = ? WHERE id = ?`
  ).bind(state, tracking, deliveredAt, id);

describe("Shipments migration", () => {
  it("turns each Order's single Shipment into a Shipment of all its Pieces", async () => {
    const shop = await openShop();
    const { payload } = shop;
    await seedSettings(payload);
    shop.clock.set("2027-03-01T10:00:00.000Z");

    const [a, b, c, d] = await Promise.all(
      Array.from({ length: 4 }, async () => await seedPiece(payload))
    );

    const shipped = await paidOrder(shop, customer(), [a.id, b.id]);
    const delivered = await paidOrder(shop, customer(), [c.id]);
    const confirmed = await paidOrder(shop, customer(), [d.id]);
    shop.clock.advance(61 * MINUTE);
    await runCron(shop);

    const args = {
      db: payload.db.drizzle,
      payload,
      req: await createPayloadRequest({ payload }),
    };

    // Back to one Shipment stored on each Order
    await versions.down(args);
    await shipments.down(args);

    await env.DATABASE.batch([
      oldShipment(shipped.id, "shipped", "0001", null),
      oldShipment(
        delivered.id,
        "delivered",
        "0002",
        "2027-03-04T12:00:00.000Z"
      ),
    ]);

    await shipments.up(args);
    await versions.up(args);

    const found = async (orderId: string) => {
      const { docs } = await payload.find({
        collection: "shipments",
        where: { order: { equals: orderId } },
        depth: 0,
        overrideAccess: true,
      });

      return docs.map(
        ({ pieces, carrier, trackingNumber, sentAt, deliveredAt }) => ({
          pieces: pieces
            .map((piece) => relationId(piece) ?? "")
            .toSorted((x, y) => x.localeCompare(y)),
          carrier,
          trackingNumber,
          sentAt,
          deliveredAt: deliveredAt ?? null,
        })
      );
    };

    await expect(found(shipped.id)).resolves.toStrictEqual([
      {
        pieces: [a.id, b.id].toSorted((x, y) => x.localeCompare(y)),
        carrier: "DHL",
        trackingNumber: "0001",
        sentAt: "2027-03-02T09:00:00.000Z",
        deliveredAt: null,
      },
    ]);
    await expect(found(delivered.id)).resolves.toStrictEqual([
      {
        pieces: [c.id],
        carrier: "DHL",
        trackingNumber: "0002",
        sentAt: "2027-03-02T09:00:00.000Z",
        deliveredAt: "2027-03-04T12:00:00.000Z",
      },
    ]);
    await expect(found(confirmed.id)).resolves.toStrictEqual([]);

    // The migrated Orders carry on as before
    const late = await payload.find({
      collection: "orders",
      where: { id: { equals: delivered.id } },
      depth: 0,
      overrideAccess: true,
    });

    expect(late.docs[0]?.state).toBe("delivered");
  });
});
