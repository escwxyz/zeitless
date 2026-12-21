import { beforeAll, describe, expect, it } from "vite-plus/test";

import { asVisitor } from "@/lib/visitor.access";
import { createCatalogue } from "@/modules/ecommerce/catalogue/catalogue.server";
import { DAY, MINUTE, openShop, seedPiece, seedSettings } from "@/test/shop";
import type { Shop } from "@/test/shop";

import { previousPrice } from "./prices";

let shop: Shop;

async function currentPreviousPrice(pieceId: string) {
  const piece = await shop.payload.findByID({
    collection: "pieces",
    id: pieceId,
    overrideAccess: true,
  });

  return previousPrice(piece.priceHistory ?? []);
}

describe("the Previous Price", () => {
  beforeAll(async () => {
    shop = await openShop();
    await seedSettings(shop.payload);
  });

  it("shows a converted Previous Price across the shop without exposing history", async () => {
    const piece = await seedPiece(shop.payload, { price: 12_000 });

    const catalogue = createCatalogue(shop.payload, {
      currency: "USD",
      currencies: ["USD"],
      rate: 1.08,
    });

    await shop.commerce.reducePrice(piece.id, 8500);

    const visitor = await shop.payload.findByID({
      collection: "pieces",
      id: piece.id,
      depth: 0,
      ...asVisitor,
    });

    expect(visitor.priceHistory ?? []).toHaveLength(0);

    const page = await catalogue.browse({});
    const detail = await catalogue.piece(piece.slug);
    const cart = await catalogue.cart([piece.id]);

    for (const view of [
      page.pieces.find(({ id }) => id === piece.id),
      detail.piece,
      cart.pieces[0],
    ]) {
      expect(view).toMatchObject({
        price: { currency: "USD", amount: 9200 },
        previousPrice: { currency: "USD", amount: 13_000 },
      });
      expect(view).not.toHaveProperty("priceHistory");
    }
  });

  it.each([
    ["available", 0, "invalid-price"],
    ["available", 1.5, "invalid-price"],
    ["available", 8500, "not-a-reduction"],
    ["sold", 8000, "off-sale"],
    ["retired", 8000, "off-sale"],
  ] as const)(
    "rejects changing a %s Piece to %s cents without changing history",
    async (state, price, code) => {
      const piece = await seedPiece(shop.payload, { price: 8500, state });

      await expect(
        shop.commerce.reducePrice(piece.id, price)
      ).rejects.toMatchObject({ code });

      const stored = await shop.payload.findByID({
        collection: "pieces",
        id: piece.id,
        depth: 0,
        overrideAccess: true,
      });

      expect(stored.price).toBe(piece.price);
      expect(stored.priceHistory).toStrictEqual(piece.priceHistory);
    }
  );

  it("is the lowest Price of the 30 days before a Price Reduction", async () => {
    // The seeded €120 Price is dated by the real clock, before any of the dates below
    const piece = await seedPiece(shop.payload, { price: 12_000 });
    const shown: (number | null)[] = [];

    shop.clock.set("2027-01-10T00:00:00.000Z");
    await shop.commerce.reducePrice(piece.id, 10_000);
    shown.push(await currentPreviousPrice(piece.id));

    // 45 days later the €120 Price is outside the 30 days; €100 is the lowest in them
    shop.clock.advance(45 * DAY);
    await shop.commerce.reducePrice(piece.id, 8000);
    shown.push(await currentPreviousPrice(piece.id));

    // A week later still, the lowest in the 30 days before is €80
    shop.clock.advance(7 * DAY);
    await shop.commerce.reducePrice(piece.id, 7000);
    shown.push(await currentPreviousPrice(piece.id));

    expect(shown).toStrictEqual([12_000, 10_000, 8000]);
    await expect(shop.commerce.reducePrice(piece.id, 7500)).rejects.toThrow(
      /lower/u
    );
  });

  it("is not shown when the Price only went back down after a rise", () => {
    expect(
      previousPrice([
        { price: 10_000, from: "2027-01-01T00:00:00Z" },
        { price: 12_000, from: "2027-03-01T00:00:00Z" },
        { price: 10_000, from: "2027-03-05T00:00:00Z" },
      ])
    ).toBeNull();
    expect(
      previousPrice([{ price: 10_000, from: "2027-01-01T00:00:00Z" }])
    ).toBeNull();
  });

  it("counts a Price in effect when the 30 days began", () => {
    const start = new Date("2027-01-01T00:00:00Z").getTime();

    expect(
      previousPrice([
        { price: 9000, from: new Date(start).toISOString() },
        { price: 9500, from: new Date(start + 40 * DAY).toISOString() },
        {
          price: 8000,
          from: new Date(start + 50 * DAY + MINUTE).toISOString(),
        },
      ])
    ).toBe(9000);
  });
});
