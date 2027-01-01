import { runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import {
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

import { relationId } from "@/lib/relations";
import { asVisitor } from "@/lib/visitor.access";
import { COUNTRY_OPTIONS } from "@/modules/ecommerce/shipping/countries";
import {
  shippedCountries,
  shippingFor,
  shippingRates,
} from "@/modules/ecommerce/shipping/shipping-zones.server";
import {
  checkoutOf,
  customer,
  MINUTE,
  openShop,
  ordersFor,
  paidEvent,
  pieceState,
  pieceStates,
  runCron,
  seedPiece,
  seedSettings,
  shipTo,
  startedCheckout,
} from "@/test/shop";
import type { Shop } from "@/test/shop";

let shop: Shop;
let zones: Awaited<ReturnType<typeof seedSettings>>;

const pieceHold = (pieceId: string) =>
  env.PIECE_HOLDS.get(env.PIECE_HOLDS.idFromName(pieceId));

async function holdAlarmAt(pieceId: string) {
  return await runInDurableObject(
    pieceHold(pieceId),
    async (_, state) => await state.storage.getAlarm()
  );
}

async function checkoutState(id: string) {
  const checkout = await checkoutOf(shop.payload, id);

  return checkout.state;
}

async function setUsdRate(rate: number) {
  const { docs } = await shop.payload.find({
    collection: "exchange-rates",
    where: { currency: { equals: "USD" } },
    overrideAccess: true,
  });

  await shop.payload.update({
    collection: "exchange-rates",
    id: docs[0].id,
    data: { rate },
    overrideAccess: true,
  });
}

async function setActive(id: string, active: boolean) {
  await shop.payload.update({
    collection: "shipping-zones",
    id,
    data: { active },
    overrideAccess: true,
  });
}

async function offeredCountries() {
  const countries = await shippedCountries(shop.payload);

  return countries.map(({ value }) => value);
}

/** Runs `end` while one storage write fails, as a transient failure after the Checkout ended. */
async function interrupted(
  fault: Exclude<keyof Shop["faults"], "email">,
  end: () => Promise<void>
) {
  shop.faults[fault] = true;

  try {
    await expect(end()).rejects.toThrow(/failed|interrupted/u);
  } finally {
    shop.faults[fault] = false;
  }
}

describe("Checkout", () => {
  beforeAll(async () => {
    shop = await openShop();
    zones = await seedSettings(shop.payload);
  });

  beforeEach(() => {
    shop.clock.set("2027-03-01T10:00:00.000Z");
  });

  describe("starting a Checkout", () => {
    it("replaces a Checkout interrupted before its Pieces became Held", async () => {
      const who = customer();
      const piece = await seedPiece(shop.payload);
      await env.DATABASE.prepare(
        "CREATE TRIGGER interrupt_hold BEFORE UPDATE OF state ON pieces WHEN NEW.state = 'held' BEGIN SELECT RAISE(ABORT, 'interrupted'); END"
      ).run();

      try {
        await expect(
          shop.commerce.startCheckout(
            who,
            { pieces: [piece.id], shippingAddress: shipTo("DE") },
            "EUR"
          )
        ).rejects.toThrow(/interrupted/u);
      } finally {
        await env.DATABASE.prepare("DROP TRIGGER interrupt_hold").run();
      }

      const next = await startedCheckout(shop, who, [piece.id]);

      await expect(checkoutState(next.checkoutId)).resolves.toBe("active");
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe("held");
    });

    it("holds every Piece in the Cart and fixes their amounts", async () => {
      const [first, second] = [
        await seedPiece(shop.payload),
        await seedPiece(shop.payload),
      ];

      const { checkoutId, session } = await startedCheckout(shop, customer(), [
        first.id,
        second.id,
      ]);

      const checkout = await checkoutOf(shop.payload, checkoutId);

      await expect(
        pieceStates(shop.payload, [first.id, second.id])
      ).resolves.toStrictEqual(["held", "held"]);
      expect(session).toMatchObject({
        currency: "EUR",
        lines: [{ amount: 8500 }, { amount: 8500 }],
      });
      expect(checkout).toMatchObject({
        state: "active",
        holdExpiresAt: "2027-03-01T10:30:00.000Z",
      });
      // Stripe's session can't end sooner than the Hold
      expect(session.expiresAt.getTime()).toBeGreaterThanOrEqual(
        new Date(checkout.holdExpiresAt).getTime()
      );
    });

    it("holds nothing when one Piece in the Cart is no longer available", async () => {
      const available = await seedPiece(shop.payload);
      const sold = await seedPiece(shop.payload, { state: "sold" });

      const result = await shop.commerce.startCheckout(
        customer(),
        { pieces: [available.id, sold.id], shippingAddress: shipTo("DE") },
        "EUR"
      );

      expect(result).toStrictEqual({ kind: "unavailable", pieces: [sold.id] });
      await expect(pieceState(shop.payload, available.id)).resolves.toBe(
        "available"
      );
    });

    it("gives the Hold to exactly one of several Checkouts that start at the same moment", async () => {
      const piece = await seedPiece(shop.payload);

      const results = await Promise.all(
        [customer(), customer(), customer()].map(
          async (who) =>
            await shop.commerce.startCheckout(
              who,
              { pieces: [piece.id], shippingAddress: shipTo("DE") },
              "EUR"
            )
        )
      );

      expect(results.map(({ kind }) => kind).toSorted()).toStrictEqual([
        "started",
        "unavailable",
        "unavailable",
      ]);
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe("held");
    });

    it("serializes simultaneous Checkouts for one Customer with different Carts", async () => {
      const who = customer();

      const pieces = [
        await seedPiece(shop.payload),
        await seedPiece(shop.payload),
      ];

      const starts = await Promise.all(
        pieces.map(
          async (piece) => await startedCheckout(shop, who, [piece.id])
        )
      );

      const states = await Promise.all(
        starts.map(async (start) => await checkoutState(start.checkoutId))
      );

      const availability = await pieceStates(
        shop.payload,
        pieces.map((piece) => piece.id)
      );

      expect(states.toSorted()).toStrictEqual(["abandoned", "active"]);
      expect(availability.toSorted()).toStrictEqual(["available", "held"]);
    });

    it("keeps every Piece Held until a failed expiration is retried", async () => {
      const who = customer();
      const piece = await seedPiece(shop.payload);
      const { checkoutId } = await startedCheckout(shop, who, [piece.id]);
      shop.stripe.failExpiration = true;

      try {
        await expect(
          shop.commerce.abandonCheckout(checkoutId)
        ).resolves.toBeFalsy();
        await expect(checkoutState(checkoutId)).resolves.toBe("active");
        await expect(pieceState(shop.payload, piece.id)).resolves.toBe("held");
      } finally {
        shop.stripe.failExpiration = false;
      }

      shop.clock.advance(3 * MINUTE);
      await runCron(shop);

      await expect(pieceState(shop.payload, piece.id)).resolves.toBe(
        "available"
      );
    });

    it("preserves the full Hold when its alarm arrives early", async () => {
      const piece = await seedPiece(shop.payload);

      const { checkoutId, session } = await startedCheckout(shop, customer(), [
        piece.id,
      ]);

      shop.clock.advance(29 * MINUTE);
      await runDurableObjectAlarm(pieceHold(piece.id));

      await expect(checkoutState(checkoutId)).resolves.toBe("active");
      expect(shop.stripe.expired).not.toContain(session.id);
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe("held");

      shop.clock.advance(MINUTE);

      await expect(
        runDurableObjectAlarm(pieceHold(piece.id))
      ).resolves.toBeTruthy();
      await expect(checkoutState(checkoutId)).resolves.toBe("expired");
    });

    it("keeps the replacement Hold deadline when an old expiry fails", async () => {
      const who = customer();
      const piece = await seedPiece(shop.payload);
      const first = await startedCheckout(shop, who, [piece.id]);
      shop.clock.advance(30 * MINUTE);

      let replacementId = "";

      const expiration = vi
        .spyOn(shop.stripe.port, "expireSession")
        .mockImplementationOnce(async () => {
          const replacement = await startedCheckout(shop, who, [piece.id]);
          replacementId = replacement.checkoutId;
          throw new Error("Old expiration failed");
        });

      try {
        await expect(
          runDurableObjectAlarm(pieceHold(piece.id))
        ).rejects.toThrow(/Old expiration failed/u);
      } finally {
        expiration.mockRestore();
      }

      await expect(checkoutState(first.checkoutId)).resolves.toBe("abandoned");
      await expect(holdAlarmAt(piece.id)).resolves.toBe(
        Date.parse("2027-03-01T11:00:00.000Z")
      );

      shop.clock.advance(29 * MINUTE);
      await runDurableObjectAlarm(pieceHold(piece.id));

      await expect(checkoutState(replacementId)).resolves.toBe("active");
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe("held");

      shop.clock.advance(MINUTE);
      await runDurableObjectAlarm(pieceHold(piece.id));

      await expect(checkoutState(replacementId)).resolves.toBe("expired");
    });

    it("releases every Piece when the Hold expires", async () => {
      const [first, second] = [
        await seedPiece(shop.payload),
        await seedPiece(shop.payload),
      ];

      const { checkoutId, session } = await startedCheckout(shop, customer(), [
        first.id,
        second.id,
      ]);

      shop.clock.advance(30 * MINUTE);

      await expect(
        runDurableObjectAlarm(pieceHold(first.id))
      ).resolves.toBeTruthy();
      await expect(
        pieceStates(shop.payload, [first.id, second.id])
      ).resolves.toStrictEqual(["available", "available"]);
      await expect(checkoutState(checkoutId)).resolves.toBe("expired");
      expect(shop.stripe.expired).toContain(session.id);
      // The other Piece's alarm finds nothing left to do
      await expect(
        runDurableObjectAlarm(pieceHold(second.id))
      ).resolves.toBeFalsy();
    });

    it("abandons the Customer's previous Checkout when they start another", async () => {
      const who = customer();
      const piece = await seedPiece(shop.payload);
      const other = await seedPiece(shop.payload);

      const first = await startedCheckout(shop, who, [piece.id]);
      const second = await startedCheckout(shop, who, [piece.id, other.id]);

      await expect(checkoutState(first.checkoutId)).resolves.toBe("abandoned");
      expect(shop.stripe.expired).toContain(first.session.id);
      await expect(checkoutState(second.checkoutId)).resolves.toBe("active");
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe("held");
    });

    it("abandons the original Checkout even if the replacement Cart is unavailable", async () => {
      const who = customer();
      const original = await seedPiece(shop.payload);
      const sold = await seedPiece(shop.payload, { state: "sold" });
      const { checkoutId } = await startedCheckout(shop, who, [original.id]);

      const result = await shop.commerce.startCheckout(
        who,
        { pieces: [sold.id], shippingAddress: shipTo("DE") },
        "EUR"
      );

      expect(result.kind).toBe("unavailable");
      await expect(checkoutState(checkoutId)).resolves.toBe("abandoned");
      await expect(pieceState(shop.payload, original.id)).resolves.toBe(
        "available"
      );
    });

    it("blocks replacement while Stripe has received payment and the webhook is pending", async () => {
      const who = customer();
      const original = await seedPiece(shop.payload);
      const other = await seedPiece(shop.payload);

      const { checkoutId, session } = await startedCheckout(shop, who, [
        original.id,
      ]);

      shop.stripe.paid.add(session.id);

      await expect(
        shop.commerce.startCheckout(
          who,
          { pieces: [other.id], shippingAddress: shipTo("DE") },
          "EUR"
        )
      ).rejects.toThrow(/previous payment/u);
      await expect(
        pieceStates(shop.payload, [original.id, other.id])
      ).resolves.toStrictEqual(["held", "available"]);
      await expect(
        shop.commerce.recordPayment(paidEvent(checkoutId, session.id))
      ).resolves.toBe("order-created");
    });

    it("releases the Hold when the Customer leaves the payment page", async () => {
      const piece = await seedPiece(shop.payload);

      const { checkoutId, session } = await startedCheckout(shop, customer(), [
        piece.id,
      ]);

      const token = new URL(session.cancelUrl).searchParams.get("token") ?? "";

      await expect(
        shop.commerce.abandonCheckout(checkoutId, { token: "wrong" })
      ).resolves.toBeFalsy();
      await expect(
        shop.commerce.abandonCheckout(checkoutId, { token })
      ).resolves.toBeTruthy();
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe(
        "available"
      );
    });
  });

  describe("paying", () => {
    it("turns the Checkout into an Order and sells its Pieces", async () => {
      const who = customer();
      const piece = await seedPiece(shop.payload);

      const { checkoutId, session } = await startedCheckout(shop, who, [
        piece.id,
      ]);

      await expect(
        shop.commerce.recordPayment(paidEvent(checkoutId, session.id))
      ).resolves.toBe("order-created");

      const [order] = await ordersFor(shop.payload, who.email);

      expect(order).toMatchObject({
        state: "paid",
        lines: [{ piece: piece.id, amount: 8500, baseAmount: 8500 }],
        shippingAmount: 500,
        total: 9000,
        cancellationWindowClosesAt: "2027-03-01T11:00:00.000Z",
      });
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe("sold");
      expect(shop.emails.at(-1)).toMatchObject({
        kind: "order-confirmation",
        to: who.email,
      });
    });

    it("names the Brands on Stripe's page and ships to the Checkout's own address", async () => {
      const who = customer();
      const piece = await seedPiece(shop.payload);

      const brand = await shop.payload.findByID({
        collection: "brands",
        id: relationId(piece.brands?.[0]) ?? "",
        overrideAccess: true,
      });

      const { checkoutId, session } = await startedCheckout(shop, who, [
        piece.id,
      ]);

      expect(session.lines).toStrictEqual([
        { name: `${brand.name} ${piece.title}`, amount: 8500 },
      ]);

      await shop.commerce.recordPayment(
        paidEvent(checkoutId, session.id, { shippingAddress: null })
      );

      const [order] = await ordersFor(shop.payload, who.email);

      expect(order.shippingAddress).toMatchObject(shipTo("DE"));
      // Empty, as it is the Shipping Address
      expect(order.invoiceAddress?.line1 ?? null).toBeNull();
    });

    it("uses the address Stripe collected for a Checkout without its own", async () => {
      const who = customer();
      const piece = await seedPiece(shop.payload);

      const { checkoutId, session } = await startedCheckout(shop, who, [
        piece.id,
      ]);

      await env.DATABASE.prepare(
        "UPDATE checkouts SET shipping_address_name = NULL, shipping_address_line1 = NULL, shipping_address_city = NULL WHERE id = ?"
      )
        .bind(checkoutId)
        .run();
      await shop.commerce.recordPayment(paidEvent(checkoutId, session.id));

      const [order] = await ordersFor(shop.payload, who.email);

      expect(order.shippingAddress).toMatchObject({
        name: "Alex Example",
        line1: "Torstraße 1",
        city: "Berlin",
        country: "DE",
      });
    });

    it("creates the Order when the Customer returns before the webhook", async () => {
      const who = customer();
      const piece = await seedPiece(shop.payload);

      const { checkoutId, session } = await startedCheckout(shop, who, [
        piece.id,
      ]);

      // Not paid yet: nothing changes
      await expect(
        shop.commerce.confirmCheckout(session.id)
      ).resolves.toMatchObject({ state: "active", order: null });

      shop.stripe.paid.add(session.id);
      const confirmed = await shop.commerce.confirmCheckout(session.id);
      const [order] = await ordersFor(shop.payload, who.email);

      expect(confirmed).toMatchObject({ state: "completed", order: order.id });
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe("sold");

      // The webhook and a reload find it done
      await expect(
        shop.commerce.recordPayment(paidEvent(checkoutId, session.id))
      ).resolves.toBe("already-recorded");

      await shop.commerce.confirmCheckout(session.id);

      expect(shop.emails.filter(({ to }) => to === who.email)).toHaveLength(1);
    });

    it("confirms nothing for a session the shop doesn't know", async () => {
      await expect(
        shop.commerce.confirmCheckout("cs_unknown")
      ).resolves.toBeNull();
    });

    it("settles a paid Checkout at its deadline when no webhook ever arrives", async () => {
      const who = customer();
      const piece = await seedPiece(shop.payload);

      const { checkoutId, session } = await startedCheckout(shop, who, [
        piece.id,
      ]);

      shop.stripe.paid.add(session.id);
      shop.clock.advance(33 * MINUTE);
      await runCron(shop);

      await expect(checkoutState(checkoutId)).resolves.toBe("completed");
      await expect(ordersFor(shop.payload, who.email)).resolves.toHaveLength(1);
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe("sold");
    });

    it("keeps the Piece Sold when payment wins while expiry is in flight", async () => {
      const who = customer();
      const piece = await seedPiece(shop.payload);

      const { checkoutId, session } = await startedCheckout(shop, who, [
        piece.id,
      ]);

      shop.clock.advance(30 * MINUTE);

      const expiration = vi
        .spyOn(shop.stripe.port, "expireSession")
        .mockImplementationOnce(async () => {
          await shop.commerce.recordPayment(paidEvent(checkoutId, session.id));
          throw new Error("Expiration timed out");
        });

      try {
        await expect(
          runDurableObjectAlarm(pieceHold(piece.id))
        ).rejects.toThrow(/Expiration timed out/u);
      } finally {
        expiration.mockRestore();
      }

      await expect(
        runDurableObjectAlarm(pieceHold(piece.id))
      ).resolves.toBeFalsy();
      await expect(checkoutState(checkoutId)).resolves.toBe("completed");
      await expect(ordersFor(shop.payload, who.email)).resolves.toHaveLength(1);
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe("sold");
    });

    it.each(["expired", "abandoned"] as const)(
      "refunds late payment on a disputed %s Checkout",
      async (state) => {
        const who = customer();
        const piece = await seedPiece(shop.payload);

        const { checkoutId, session } = await startedCheckout(shop, who, [
          piece.id,
        ]);

        await shop.payload.update({
          collection: "checkouts",
          id: checkoutId,
          data: { state, releaseBlocked: true },
          overrideAccess: true,
        });
        const late = paidEvent(checkoutId, session.id);

        await expect(shop.commerce.recordPayment(late)).resolves.toBe(
          "refunded"
        );
        expect(shop.stripe.refunds).toContainEqual(
          expect.objectContaining({ paymentIntentId: late.paymentIntentId })
        );
        await expect(ordersFor(shop.payload, who.email)).resolves.toHaveLength(
          0
        );
        await expect(pieceState(shop.payload, piece.id)).resolves.toBe("held");
      }
    );

    it("retries closing a disputed Checkout through the sweep without releasing its Hold", async () => {
      const piece = await seedPiece(shop.payload);

      const { checkoutId, session } = await startedCheckout(shop, customer(), [
        piece.id,
      ]);

      await shop.payload.update({
        collection: "checkouts",
        id: checkoutId,
        data: { releaseBlocked: true },
        overrideAccess: true,
      });
      shop.clock.advance(30 * MINUTE);
      shop.stripe.failExpiration = true;

      try {
        await expect(
          runDurableObjectAlarm(pieceHold(piece.id))
        ).rejects.toThrow("Stripe expiration failed");
      } finally {
        shop.stripe.failExpiration = false;
      }

      await expect(checkoutState(checkoutId)).resolves.toBe("active");

      shop.clock.advance(3 * MINUTE);
      await shop.commerce.runScheduledWork();

      expect(shop.stripe.expired).toContain(session.id);
      await expect(checkoutState(checkoutId)).resolves.toBe("expired");
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe("held");
      await expect(
        runDurableObjectAlarm(pieceHold(piece.id))
      ).resolves.toBeTruthy();
    });

    it("refunds a payment that arrives after the Checkout expired, and creates no Order", async () => {
      const who = customer();
      const piece = await seedPiece(shop.payload);

      const { checkoutId, session } = await startedCheckout(shop, who, [
        piece.id,
      ]);

      shop.clock.advance(30 * MINUTE);
      await runDurableObjectAlarm(pieceHold(piece.id));
      const late = paidEvent(checkoutId, session.id);

      await expect(shop.commerce.recordPayment(late)).resolves.toBe("refunded");
      expect(shop.stripe.refunds).toContainEqual(
        expect.objectContaining({ paymentIntentId: late.paymentIntentId })
      );
      await expect(ordersFor(shop.payload, who.email)).resolves.toHaveLength(0);
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe(
        "available"
      );
    });

    it.each([
      { alarm: true, before: "sold", outcome: "already-recorded" },
      { alarm: false, before: "held", outcome: "order-created" },
    ])(
      "honours payment despite a delayed webhook (alarm fired $alarm)",
      async ({ alarm, before, outcome }) => {
        const who = customer();
        const piece = await seedPiece(shop.payload);

        const { checkoutId, session } = await startedCheckout(shop, who, [
          piece.id,
        ]);

        shop.stripe.paid.add(session.id);
        shop.clock.advance(30 * MINUTE + 5000);

        if (alarm) {
          await runDurableObjectAlarm(pieceHold(piece.id));
        }

        await expect(pieceState(shop.payload, piece.id)).resolves.toBe(before);
        await expect(
          shop.commerce.recordPayment(paidEvent(checkoutId, session.id))
        ).resolves.toBe(outcome);
        await expect(ordersFor(shop.payload, who.email)).resolves.toHaveLength(
          1
        );
        await expect(pieceState(shop.payload, piece.id)).resolves.toBe("sold");
      }
    );

    it("refunds a payment for an abandoned Checkout", async () => {
      const who = customer();
      const piece = await seedPiece(shop.payload);
      const first = await startedCheckout(shop, who, [piece.id]);
      await startedCheckout(shop, who, [piece.id]);

      await expect(
        shop.commerce.recordPayment(
          paidEvent(first.checkoutId, first.session.id)
        )
      ).resolves.toBe("refunded");
    });

    it("gives a Stripe event delivered twice no further effect", async () => {
      const who = customer();
      const piece = await seedPiece(shop.payload);

      const { checkoutId, session } = await startedCheckout(shop, who, [
        piece.id,
      ]);

      const event = paidEvent(checkoutId, session.id);
      const refundsBefore = shop.stripe.refunds.length;

      const outcomes = [
        await shop.commerce.recordPayment(event),
        await shop.commerce.recordPayment(event),
        // The same payment under another event ID is recognised too
        await shop.commerce.recordPayment({
          ...event,
          id: `${event.id}-again`,
        }),
      ];

      expect(outcomes).toStrictEqual([
        "order-created",
        "duplicate",
        "already-recorded",
      ]);
      await expect(ordersFor(shop.payload, who.email)).resolves.toHaveLength(1);
      expect(shop.stripe.refunds).toHaveLength(refundsBefore);
    });

    it("expires the Checkout when Stripe reports the payment failed", async () => {
      const piece = await seedPiece(shop.payload);

      const { checkoutId, session } = await startedCheckout(shop, customer(), [
        piece.id,
      ]);

      await expect(
        shop.commerce.recordPayment({
          id: `evt_failed_${checkoutId}`,
          type: "failed",
          checkoutId,
          sessionId: session.id,
        })
      ).resolves.toBe("checkout-expired");
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe(
        "available"
      );
    });
  });

  describe("a Checkout whose cleanup fails after it ends", () => {
    it("retries abandonment after the last Hold is gone, even after another outage", async () => {
      const piece = await seedPiece(shop.payload);

      const { checkoutId } = await startedCheckout(shop, customer(), [
        piece.id,
      ]);

      await interrupted("releasePieces", async () => {
        await shop.commerce.abandonCheckout(checkoutId);
      });

      await expect(
        runDurableObjectAlarm(pieceHold(piece.id))
      ).resolves.toBeFalsy();

      const release = env.CHECKOUT_RELEASES.getByName(checkoutId);
      shop.faults.releasePieces = true;

      try {
        await runDurableObjectAlarm(release);
      } finally {
        shop.faults.releasePieces = false;
      }

      await expect(pieceState(shop.payload, piece.id)).resolves.toBe("held");
      await expect(runDurableObjectAlarm(release)).resolves.toBeTruthy();
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe(
        "available"
      );
      await expect(runDurableObjectAlarm(release)).resolves.toBeFalsy();

      await startedCheckout(shop, customer(), [piece.id]);
    });

    it("keeps the whole Cart Held until the failed Hold release succeeds", async () => {
      const first = await seedPiece(shop.payload);
      const second = await seedPiece(shop.payload);
      const ids = [first.id, second.id];
      const { checkoutId } = await startedCheckout(shop, customer(), ids);
      shop.blockedHolds.add(second.id);

      try {
        await expect(shop.commerce.abandonCheckout(checkoutId)).rejects.toThrow(
          /interrupted/u
        );
      } finally {
        shop.blockedHolds.delete(second.id);
      }

      await expect(pieceStates(shop.payload, ids)).resolves.toStrictEqual([
        "held",
        "held",
      ]);
      await expect(
        runDurableObjectAlarm(pieceHold(first.id))
      ).resolves.toBeFalsy();
      await expect(
        runDurableObjectAlarm(env.CHECKOUT_RELEASES.getByName(checkoutId))
      ).resolves.toBeTruthy();
      await expect(pieceStates(shop.payload, ids)).resolves.toStrictEqual([
        "available",
        "available",
      ]);

      await startedCheckout(shop, customer(), ids);
    });

    it("recovers expiry after the Hold was removed", async () => {
      const piece = await seedPiece(shop.payload);

      const { checkoutId } = await startedCheckout(shop, customer(), [
        piece.id,
      ]);

      shop.clock.advance(30 * MINUTE);
      await interrupted("releasePieces", async () => {
        await runDurableObjectAlarm(pieceHold(piece.id));
      });

      await expect(checkoutState(checkoutId)).resolves.toBe("expired");
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe("held");
      await expect(
        runDurableObjectAlarm(env.CHECKOUT_RELEASES.getByName(checkoutId))
      ).resolves.toBeTruthy();
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe(
        "available"
      );
    });

    it("preserves a replacement Hold until its deadline after a lost commit response", async () => {
      const piece = await seedPiece(shop.payload);

      const { checkoutId } = await startedCheckout(shop, customer(), [
        piece.id,
      ]);

      await interrupted("afterRelease", async () => {
        await shop.commerce.abandonCheckout(checkoutId);
      });
      shop.clock.advance(10 * MINUTE);
      const next = await startedCheckout(shop, customer(), [piece.id]);

      await expect(
        runDurableObjectAlarm(env.CHECKOUT_RELEASES.getByName(checkoutId))
      ).resolves.toBeTruthy();

      await expect(holdAlarmAt(piece.id)).resolves.toBe(
        Date.parse("2027-03-01T10:40:00.000Z")
      );

      shop.clock.advance(29 * MINUTE);

      await expect(checkoutState(next.checkoutId)).resolves.toBe("active");
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe("held");

      shop.clock.advance(MINUTE);

      await runDurableObjectAlarm(pieceHold(piece.id));

      await expect(checkoutState(next.checkoutId)).resolves.toBe("expired");
    });

    it("stops automatic retries without touching Holds flagged for reconciliation", async () => {
      const piece = await seedPiece(shop.payload);

      const { checkoutId } = await startedCheckout(shop, customer(), [
        piece.id,
      ]);

      await interrupted("releaseHolds", async () => {
        await shop.commerce.abandonCheckout(checkoutId);
      });
      await shop.payload.update({
        collection: "checkouts",
        id: checkoutId,
        data: { releaseBlocked: true },
        overrideAccess: true,
      });
      const release = env.CHECKOUT_RELEASES.getByName(checkoutId);

      await expect(runDurableObjectAlarm(release)).resolves.toBeTruthy();
      await expect(
        shop.commerce.abandonCheckout(checkoutId)
      ).resolves.toBeFalsy();

      shop.clock.advance(3 * MINUTE);
      await shop.commerce.runScheduledWork();

      await expect(runDurableObjectAlarm(release)).resolves.toBeFalsy();
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe("held");
      await expect(holdAlarmAt(piece.id)).resolves.toBe(
        Date.parse("2027-03-01T10:30:00.000Z")
      );
    });

    it("is finished by its Hold alarm firing again", async () => {
      const piece = await seedPiece(shop.payload);

      const { checkoutId } = await startedCheckout(shop, customer(), [
        piece.id,
      ]);

      shop.clock.advance(30 * MINUTE);

      await interrupted("releaseHolds", async () => {
        await runDurableObjectAlarm(pieceHold(piece.id));
      });

      await expect(checkoutState(checkoutId)).resolves.toBe("expired");
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe("held");

      await expect(
        runDurableObjectAlarm(pieceHold(piece.id))
      ).resolves.toBeTruthy();
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe(
        "available"
      );
    });

    it("recovers a missed registration while Stripe expiration fails elsewhere", async () => {
      const other = await seedPiece(shop.payload);
      const active = await startedCheckout(shop, customer(), [other.id]);
      shop.clock.advance(30 * MINUTE);
      const piece = await seedPiece(shop.payload);

      const { checkoutId } = await startedCheckout(shop, customer(), [
        piece.id,
      ]);

      await interrupted("registerRelease", async () => {
        await shop.commerce.abandonCheckout(checkoutId);
      });

      await expect(checkoutState(checkoutId)).resolves.toBe("abandoned");

      await expect(
        runDurableObjectAlarm(env.CHECKOUT_RELEASES.getByName(checkoutId))
      ).resolves.toBeFalsy();

      shop.clock.advance(3 * MINUTE);
      shop.stripe.failExpiration = true;

      try {
        const first = await shop.commerce.runScheduledWork();
        const second = await shop.commerce.runScheduledWork();

        expect(first.checkoutReleasesResumed).toBe(1);
        expect(second.checkoutReleasesResumed).toBe(0);
        await expect(checkoutState(active.checkoutId)).resolves.toBe("active");
        await expect(pieceState(shop.payload, other.id)).resolves.toBe("held");
      } finally {
        shop.stripe.failExpiration = false;
      }

      await expect(pieceState(shop.payload, piece.id)).resolves.toBe(
        "available"
      );
    });

    it("retries cleanup before acknowledging a redelivered payment failure", async () => {
      const piece = await seedPiece(shop.payload);

      const { checkoutId, session } = await startedCheckout(shop, customer(), [
        piece.id,
      ]);

      const failed = {
        id: `evt_failed_${checkoutId}`,
        type: "failed" as const,
        checkoutId,
        sessionId: session.id,
      };

      const deliver = async () => {
        await shop.commerce.recordPayment(failed);
      };

      await interrupted("releaseHolds", deliver);

      await expect(checkoutState(checkoutId)).resolves.toBe("expired");

      await interrupted("releaseHolds", deliver);

      await expect(pieceState(shop.payload, piece.id)).resolves.toBe("held");

      await expect(shop.commerce.recordPayment(failed)).resolves.toBe(
        "checkout-expired"
      );
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe(
        "available"
      );
      await expect(shop.commerce.recordPayment(failed)).resolves.toBe(
        "duplicate"
      );
    });

    it("releases after verified failure before Stripe redelivers", async () => {
      const piece = await seedPiece(shop.payload);

      const { checkoutId, session } = await startedCheckout(shop, customer(), [
        piece.id,
      ]);

      const failed = {
        id: `evt_failed_${checkoutId}`,
        type: "failed" as const,
        checkoutId,
        sessionId: session.id,
      };

      await interrupted("releasePieces", async () => {
        await shop.commerce.recordPayment(failed);
      });

      await expect(checkoutState(checkoutId)).resolves.toBe("expired");

      await expect(
        runDurableObjectAlarm(env.CHECKOUT_RELEASES.getByName(checkoutId))
      ).resolves.toBeTruthy();
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe(
        "available"
      );
      await expect(shop.commerce.recordPayment(failed)).resolves.toBe(
        "checkout-expired"
      );
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe(
        "available"
      );
    });

    it("lets the Customer start again once it is finished", async () => {
      const who = customer();
      const piece = await seedPiece(shop.payload);
      const { checkoutId } = await startedCheckout(shop, who, [piece.id]);

      await interrupted("releasePieces", async () => {
        await shop.commerce.abandonCheckout(checkoutId);
      });

      // Starting again ends the previous Checkout first, which finishes its release
      await expect(
        startedCheckout(shop, who, [piece.id])
      ).resolves.toMatchObject({ checkoutId: expect.any(String) });
      await expect(pieceState(shop.payload, piece.id)).resolves.toBe("held");
    });
  });

  describe("Converted Prices", () => {
    it("rounds a Converted Price and fixes it when the Checkout starts", async () => {
      const who = customer();
      const piece = await seedPiece(shop.payload, { price: 8500 });

      const { checkoutId, session } = await startedCheckout(
        shop,
        who,
        [piece.id],
        { currency: "USD" }
      );

      // €85.00 at 1.08 is $91.80, charged as $92; the €5.00 Shipping Rate is $5.40, charged as $5
      expect(session).toMatchObject({
        lines: [{ amount: 9200 }],
        shipping: { amount: 500 },
      });

      await setUsdRate(1.25);
      await shop.commerce.recordPayment(
        paidEvent(checkoutId, session.id, { currency: "USD" })
      );
      await setUsdRate(1.08);

      const [order] = await ordersFor(shop.payload, who.email);

      expect(order).toMatchObject({
        currency: "USD",
        exchangeRate: 1.08,
        total: 9700,
        lines: [{ amount: 9200, baseAmount: 8500 }],
      });
    });

    it("refuses a currency without an Exchange Rate", async () => {
      const piece = await seedPiece(shop.payload);

      await expect(
        shop.commerce.startCheckout(
          customer(),
          { pieces: [piece.id], shippingAddress: shipTo("DE") },
          "CHF"
        )
      ).rejects.toThrow(/CHF/u);
    });
  });

  describe("Shipping Rates", () => {
    it("refuses an uncovered destination before holding any Piece", async () => {
      const piece = await seedPiece(shop.payload);

      const zone = {
        collection: "shipping-zones",
        id: zones.world.id,
        overrideAccess: true,
      } as const;

      await shop.payload.update({
        ...zone,
        data: { restOfWorld: false, countries: ["JP"] },
      });

      try {
        await expect(
          shippingFor(shop.payload, "US", asVisitor)
        ).resolves.toBeNull();
        await expect(
          shop.commerce.startCheckout(
            customer(),
            { pieces: [piece.id], shippingAddress: shipTo("US") },
            "EUR"
          )
        ).rejects.toMatchObject({ code: "no-shipping" });
        await expect(pieceState(shop.payload, piece.id)).resolves.toBe(
          "available"
        );
      } finally {
        await shop.payload.update({ ...zone, data: { restOfWorld: true } });
      }
    });

    it("stops shipping to a zone that is off, without using the rest of the world instead", async () => {
      const [piece, begun] = [
        await seedPiece(shop.payload),
        await seedPiece(shop.payload),
      ];

      const who = customer();

      const { checkoutId, session } = await startedCheckout(
        shop,
        who,
        [begun.id],
        { country: "GB" }
      );

      const zone = {
        collection: "shipping-zones",
        id: zones.uk.id,
        overrideAccess: true,
      } as const;

      await shop.payload.update({ ...zone, data: { active: false } });

      try {
        await expect(
          shippingFor(shop.payload, "GB", asVisitor)
        ).resolves.toBeNull();
        await expect(
          shippingFor(shop.payload, "US", asVisitor)
        ).resolves.not.toBeNull();
        await expect(
          shop.commerce.startCheckout(
            customer(),
            { pieces: [piece.id], shippingAddress: shipTo("GB") },
            "EUR"
          )
        ).rejects.toMatchObject({ code: "no-shipping" });

        const rates = await shippingRates(shop.payload, {
          currency: "EUR",
          rate: 1,
        });

        expect(rates.map((rate) => rate.zone)).toStrictEqual([
          "Germany",
          "EU",
          "Rest of world",
        ]);

        // Whoever was already paying still gets their Order
        await shop.commerce.recordPayment(
          paidEvent(checkoutId, session.id, { shippingAddress: null })
        );

        await expect(ordersFor(shop.payload, who.email)).resolves.toHaveLength(
          1
        );
      } finally {
        await shop.payload.update({ ...zone, data: { active: true } });
      }
    });

    it("stops shipping to the rest of the world when that zone is off", async () => {
      const zone = {
        collection: "shipping-zones",
        id: zones.world.id,
        overrideAccess: true,
      } as const;

      await shop.payload.update({ ...zone, data: { active: false } });

      try {
        await expect(
          shippingFor(shop.payload, "US", asVisitor)
        ).resolves.toBeNull();
        await expect(
          shippingFor(shop.payload, "GB", asVisitor)
        ).resolves.not.toBeNull();
      } finally {
        await shop.payload.update({ ...zone, data: { active: true } });
      }
    });

    it("offers exactly the countries it has an active zone for", async () => {
      await expect(offeredCountries()).resolves.toStrictEqual(
        COUNTRY_OPTIONS.map(({ value }) => value)
      );

      try {
        await setActive(zones.uk.id, false);

        const withoutUk = await offeredCountries();

        expect(withoutUk).not.toContain("GB");
        expect(withoutUk).toHaveLength(COUNTRY_OPTIONS.length - 1);

        await setActive(zones.uk.id, true);
        await setActive(zones.world.id, false);

        // Austria, France, Germany, Netherlands, United Kingdom
        await expect(offeredCountries()).resolves.toStrictEqual([
          "AT",
          "FR",
          "DE",
          "NL",
          "GB",
        ]);
      } finally {
        await setActive(zones.uk.id, true);
        await setActive(zones.world.id, true);
      }
    });

    it("tells Staff why a used zone can't be deleted, and deletes an unused one", async () => {
      const piece = await seedPiece(shop.payload);

      const unused = await shop.payload.create({
        collection: "shipping-zones",
        data: { name: "Japan", shippingRate: 3000, countries: ["JP"] },
        overrideAccess: true,
      });

      await startedCheckout(shop, customer(), [piece.id], { country: "US" });

      // The admin panel's list deletes this way
      const { docs, errors } = await shop.payload.delete({
        collection: "shipping-zones",
        where: { id: { in: [zones.world.id, unused.id] } },
        overrideAccess: true,
      });

      expect(docs.map(({ id }) => id)).toStrictEqual([unused.id]);
      expect(errors).toMatchObject([
        {
          id: zones.world.id,
          isPublic: true,
          message: expect.stringContaining('Turn off "Active"'),
        },
      ]);
    });

    it("charges one converted Shipping Rate and keeps it when Staff change the zone and Exchange Rate", async () => {
      const who = customer();

      const pieces = [
        await seedPiece(shop.payload),
        await seedPiece(shop.payload),
      ];

      const destination = await shippingFor(shop.payload, "FR", asVisitor);
      const quote = destination?.quote({ currency: "USD", rate: 1.08 });

      const { checkoutId, session } = await startedCheckout(
        shop,
        who,
        pieces.map((piece) => piece.id),
        { country: "FR", currency: "USD" }
      );

      const zone = {
        collection: "shipping-zones",
        id: zones.eu.id,
        overrideAccess: true,
      } as const;

      await shop.payload.update({ ...zone, data: { shippingRate: 2000 } });

      try {
        await setUsdRate(1.25);
        await shop.commerce.recordPayment(
          paidEvent(checkoutId, session.id, {
            currency: "USD",
            shippingAddress: null,
          })
        );
      } finally {
        await setUsdRate(1.08);
        await shop.payload.update({ ...zone, data: { shippingRate: 1200 } });
      }

      const [order] = await ordersFor(shop.payload, who.email);

      expect(quote).toStrictEqual({
        zone: "EU",
        shipping: { currency: "USD", amount: 1300 },
        dutiesOnDelivery: false,
      });
      expect(session.shipping).toStrictEqual({
        address: shipTo("FR"),
        amount: quote?.shipping.amount,
        name: quote?.zone,
      });
      expect(order).toMatchObject({
        currency: "USD",
        exchangeRate: 1.08,
        shippingAmount: 1300,
        total: 19_700,
      });
    });

    it.each([
      ["DE", "Germany", 500, false],
      ["FR", "EU", 1200, false],
      ["GB", "UK", 1800, true],
      ["US", "Rest of world", 3500, true],
    ] as const)(
      "charges the Shipping Zone's rate for %s",
      async (country, zone, amount, dutiesOnDelivery) => {
        const destination = await shippingFor(shop.payload, country, asVisitor);
        const quote = destination?.quote({ currency: "EUR", rate: 1 });
        const piece = await seedPiece(shop.payload);

        const { session } = await startedCheckout(
          shop,
          customer(),
          [piece.id],
          { country }
        );

        expect(quote).toStrictEqual({
          zone,
          shipping: { amount, currency: "EUR" },
          dutiesOnDelivery,
        });
        expect(session.shipping).toStrictEqual({
          name: zone,
          amount,
          address: shipTo(country),
        });
        expect(session.shippingNote !== undefined).toBe(dutiesOnDelivery);
      }
    );
  });
});
