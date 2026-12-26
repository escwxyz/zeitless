import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it, vi } from "vite-plus/test";

import { commerceDependencies } from "@/modules/ecommerce/commerce/runtime.server";
import {
  customer,
  openShop,
  paidOrder,
  pieceStates,
  runCron,
  seedDrop,
  seedPiece,
  seedSettings,
  shipTo,
  startedCheckout,
} from "@/test/shop";
import type { Shop } from "@/test/shop";

let shop: Shop;

const remindersFor = (dropName: string) =>
  shop.emails.filter(
    (email) => email.kind === "drop-reminder" && email.dropName === dropName
  );

async function scheduledDrop() {
  shop.clock.set("2027-04-02T16:00:00.000Z");

  const drop = await seedDrop(shop.payload, {
    releaseAt: "2027-04-02T17:00:00.000Z",
  });

  const pieces = [
    await seedPiece(shop.payload, { state: "scheduled", drop: drop.id }),
    await seedPiece(shop.payload, { state: "scheduled", drop: drop.id }),
  ];

  return { drop, ids: pieces.map(({ id }) => id) };
}

async function limitedDrop() {
  shop.clock.set("2027-05-01T12:00:00.000Z");

  const drop = await seedDrop(shop.payload, {
    releaseAt: "2027-05-01T11:00:00.000Z",
    dropLimit: 2,
  });

  const pieces = await Promise.all(
    [1, 2, 3, 4].map(
      async () => await seedPiece(shop.payload, { drop: drop.id })
    )
  );

  return { drop, ids: pieces.map(({ id }) => id) };
}

describe("Drops", () => {
  beforeAll(async () => {
    shop = await openShop();
    await seedSettings(shop.payload);
  });

  describe("releasing a Drop", () => {
    it("makes its Scheduled Pieces Available at its release time, not before", async () => {
      const { drop, ids } = await scheduledDrop();

      // A Scheduled Piece can be seen but not bought
      const early = await shop.commerce.startCheckout(
        customer(),
        { pieces: ids, shippingAddress: shipTo("DE") },
        "EUR"
      );

      expect(early.kind).toBe("unavailable");

      shop.clock.set("2027-04-02T16:59:00.000Z");
      await runCron(shop);

      await expect(pieceStates(shop.payload, ids)).resolves.toStrictEqual([
        "scheduled",
        "scheduled",
      ]);

      shop.clock.set("2027-04-02T17:00:00.000Z");
      await runCron(shop);

      const released = await shop.payload.findByID({
        collection: "drops",
        id: drop.id,
        overrideAccess: true,
      });

      await expect(pieceStates(shop.payload, ids)).resolves.toStrictEqual([
        "available",
        "available",
      ]);
      expect(released.releasedAt).toBe("2027-04-02T17:00:00.000Z");
    });

    it("retries the whole Drop when publishing its Pieces fails", async () => {
      const { drop, ids } = await scheduledDrop();
      await shop.commerce.subscribeToDrop("retry@example.com", drop.id);
      shop.clock.set(drop.releaseAt);
      await env.DATABASE.prepare(
        "CREATE TRIGGER interrupt_publication BEFORE UPDATE OF state ON pieces WHEN OLD.state = 'scheduled' BEGIN SELECT RAISE(ABORT, 'interrupted'); END"
      ).run();

      try {
        await expect(runCron(shop)).rejects.toThrow(/interrupted/u);
      } finally {
        await env.DATABASE.prepare("DROP TRIGGER interrupt_publication").run();
      }

      const afterFailure = await shop.payload.findByID({
        collection: "drops",
        id: drop.id,
        overrideAccess: true,
      });

      expect(afterFailure.releasedAt).toBeNull();
      expect(remindersFor(drop.name)).toHaveLength(0);

      await runCron(shop);

      await expect(pieceStates(shop.payload, ids)).resolves.toStrictEqual([
        "available",
        "available",
      ]);
      expect(remindersFor(drop.name)).toHaveLength(1);
    });

    it("rolls back Piece availability if the Drop timestamp cannot be saved", async () => {
      const { drop, ids } = await scheduledDrop();

      await expect(shop.commerce.releaseDrop(drop.id)).resolves.toBeFalsy();

      shop.clock.set(drop.releaseAt);
      await env.DATABASE.prepare(
        "CREATE TRIGGER reject_release BEFORE UPDATE OF released_at ON drops BEGIN SELECT RAISE(ABORT, 'interrupted'); END"
      ).run();

      try {
        await expect(shop.commerce.releaseDrop(drop.id)).rejects.toThrow(
          /interrupted/u
        );
      } finally {
        await env.DATABASE.prepare("DROP TRIGGER reject_release").run();
      }

      await expect(pieceStates(shop.payload, ids)).resolves.toStrictEqual([
        "scheduled",
        "scheduled",
      ]);
      await expect(shop.commerce.releaseDrop(drop.id)).resolves.toBeTruthy();
      await expect(shop.commerce.releaseDrop(drop.id)).resolves.toBeFalsy();
    });

    it("takes over reminders left by an interrupted run only after its claim expires", async () => {
      const { drop } = await scheduledDrop();
      await shop.commerce.subscribeToDrop("waiting@example.com", drop.id);
      shop.clock.set(drop.releaseAt);
      await env.DATABASE.prepare(
        "UPDATE drop_reminders SET claimed_at = ? WHERE drop_id = ?"
      )
        .bind(shop.clock.now().toISOString(), drop.id)
        .run();
      await runCron(shop);

      expect(remindersFor(drop.name)).toHaveLength(0);

      shop.clock.advance(5 * 60_000);
      await runCron(shop);

      expect(remindersFor(drop.name)).toHaveLength(1);
    });

    it("drains a large Drop in bounded batches without publishing twice", async () => {
      const { drop } = await scheduledDrop();

      const addresses = Array.from(
        { length: 27 },
        (_, index) => `subscriber${index}@example.com`
      );

      await Promise.all(
        addresses.map(async (email) => {
          await shop.commerce.subscribeToDrop(email, drop.id);
        })
      );
      shop.clock.set(drop.releaseAt);
      const first = await shop.commerce.runScheduledWork();

      expect(first.dropsReleased).toBe(1);
      expect(remindersFor(drop.name)).toHaveLength(25);

      const second = await shop.commerce.runScheduledWork();

      expect(second.dropsReleased).toBe(0);
      expect(
        remindersFor(drop.name)
          .map((message) => message.to)
          .toSorted()
      ).toStrictEqual(addresses.toSorted());
    });

    it("retries only the failed reminder after publication", async () => {
      const { drop, ids } = await scheduledDrop();
      await shop.commerce.subscribeToDrop("first@example.com", drop.id);
      await shop.commerce.subscribeToDrop("second@example.com", drop.id);
      shop.clock.set(drop.releaseAt);
      const { notifications } = await commerceDependencies();

      const send = vi
        .spyOn(notifications, "send")
        .mockRejectedValueOnce(new Error("Queue unavailable"));

      try {
        await runCron(shop);
      } finally {
        send.mockRestore();
      }

      await expect(pieceStates(shop.payload, ids)).resolves.toStrictEqual([
        "available",
        "available",
      ]);
      expect(remindersFor(drop.name)).toHaveLength(1);

      await Promise.all([runCron(shop), runCron(shop)]);
      await runCron(shop);

      expect(
        remindersFor(drop.name)
          .map((message) => message.to)
          .toSorted()
      ).toStrictEqual(["first@example.com", "second@example.com"]);
    });

    it("sends each Drop Reminder once, when the Drop is released", async () => {
      const { drop } = await scheduledDrop();
      await shop.commerce.subscribeToDrop("Fan@Example.com", drop.id);
      // Opting in twice is still one Drop Reminder
      await shop.commerce.subscribeToDrop("fan@example.com", drop.id);

      shop.clock.set("2027-04-02T17:00:00.000Z");
      await runCron(shop);
      await runCron(shop);

      expect(remindersFor(drop.name)).toStrictEqual([
        expect.objectContaining({
          to: "fan@example.com",
          dropUrl: expect.stringContaining(drop.slug),
        }),
      ]);
      await expect(
        shop.commerce.subscribeToDrop("late@example.com", drop.id)
      ).rejects.toThrow(/already been released/u);
    });
  });

  describe("the Drop Limit", () => {
    it("stops one Customer putting more of a Drop in a Checkout than it allows", async () => {
      const { drop, ids } = await limitedDrop();

      await expect(
        shop.commerce.startCheckout(
          customer(),
          { pieces: ids.slice(0, 3), shippingAddress: shipTo("DE") },
          "EUR"
        )
      ).resolves.toStrictEqual({
        kind: "drop-limit",
        drop: { id: drop.id, name: drop.name },
        limit: 2,
        alreadyBought: 0,
      });
      await expect(
        pieceStates(shop.payload, ids.slice(0, 3))
      ).resolves.toStrictEqual(["available", "available", "available"]);
    });

    it("counts what the Customer bought from the Drop before", async () => {
      const { ids } = await limitedDrop();
      const [first = "", second = "", third = "", fourth = ""] = ids;
      const who = customer();

      await paidOrder(shop, who, [first]);

      await expect(
        shop.commerce.startCheckout(
          who,
          { pieces: [second, third], shippingAddress: shipTo("DE") },
          "EUR"
        )
      ).resolves.toMatchObject({ kind: "drop-limit", alreadyBought: 1 });

      // One more is within the limit, and someone else is not affected
      await startedCheckout(shop, who, [second]);
      await startedCheckout(shop, customer(), [third, fourth]);

      await expect(pieceStates(shop.payload, ids)).resolves.toStrictEqual([
        "sold",
        "held",
        "held",
        "held",
      ]);
    });
  });
});
