import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vite-plus/test";

import { openShop, seedDrop, seedPiece, seedSettings } from "@/test/shop";
import type { Shop } from "@/test/shop";

import { createCatalogue } from "./catalogue.server";

let shop: Shop;
let catalogue: ReturnType<typeof createCatalogue>;

async function setStyle(pieceId: string, style: string) {
  await shop.payload.update({
    collection: "pieces",
    id: pieceId,
    data: { styles: [style] },
    overrideAccess: true,
  });
}

describe("A Piece's page", () => {
  beforeAll(async () => {
    shop = await openShop();
    catalogue = createCatalogue(shop.payload, {
      currency: "EUR",
      rate: 1,
      currencies: ["EUR"],
    });
  });

  it("shows only listed Pieces of the same Style beside it", async () => {
    const style = await shop.payload.create({
      collection: "styles",
      data: { name: "Gorpcore", slug: "gorpcore" },
      overrideAccess: true,
    });

    const shown = await seedPiece(shop.payload);
    const alike = await seedPiece(shop.payload);
    const draft = await seedPiece(shop.payload, { state: "draft" });
    const sold = await seedPiece(shop.payload);
    await seedPiece(shop.payload);

    await setStyle(shown.id, style.id);
    await setStyle(alike.id, style.id);
    await setStyle(draft.id, style.id);
    await setStyle(sold.id, style.id);
    await env.DATABASE.prepare("UPDATE pieces SET state = 'sold' WHERE id = ?")
      .bind(sold.id)
      .run();

    const { more } = await catalogue.piece(shown.slug);

    expect(more.style).toBe("gorpcore");
    expect(more.pieces.map(({ id }) => id)).toStrictEqual([alike.id]);
  });

  it("falls back to the whole catalogue without a Style", async () => {
    const plain = await seedPiece(shop.payload);
    const { more } = await catalogue.piece(plain.slug);

    expect(more.style).toBeUndefined();
    expect(more.pieces.length).toBeGreaterThan(0);
    expect(more.pieces.map(({ id }) => id)).not.toContain(plain.id);
  });

  it("lists each Shipping Zone's converted rate, the rest of the world last", async () => {
    const { world } = await seedSettings(shop.payload);

    // Cheaper than every named zone, to show that it still comes last
    await shop.payload.update({
      collection: "shipping-zones",
      id: world.id,
      data: { shippingRate: 100 },
      overrideAccess: true,
    });

    const piece = await seedPiece(shop.payload);

    const inDollars = createCatalogue(shop.payload, {
      currency: "USD",
      rate: 1.08,
      currencies: ["EUR", "USD"],
    });

    const { shippingRates } = await inDollars.piece(piece.slug);

    expect(
      shippingRates.map(({ zone, rate }) => [zone, rate.amount, rate.currency])
    ).toStrictEqual([
      ["Germany", 500, "USD"],
      ["EU", 1300, "USD"],
      ["UK", 1900, "USD"],
      ["Rest of world", 100, "USD"],
    ]);
  });

  it("announces the earliest Drop that is not released", async () => {
    await seedDrop(shop.payload, { releaseAt: "2027-06-01T10:00:00.000Z" });

    const next = await seedDrop(shop.payload, {
      releaseAt: "2027-05-01T10:00:00.000Z",
    });

    const released = await seedDrop(shop.payload, {
      releaseAt: "2027-02-01T10:00:00.000Z",
    });

    await shop.commerce.releaseDrop(released.id);
    const { nextDrop } = await catalogue.shell();

    expect(nextDrop?.slug).toBe(next.slug);
  });
});
