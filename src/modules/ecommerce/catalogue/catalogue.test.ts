import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vite-plus/test";

import { openShop, seedDrop } from "@/test/shop";

import { createCatalogue } from "./catalogue.server";

let catalogue: ReturnType<typeof createCatalogue>;
let slug: string;

const ids = Array.from(
  { length: 121 },
  (_, i) => `piece-${String(i + 1).padStart(3, "0")}`
);

describe("Customer catalogue", () => {
  beforeAll(async () => {
    const shop = await openShop();

    const drop = await seedDrop(shop.payload, {
      releaseAt: "2027-01-01T10:00:00.000Z",
    });

    ({ slug } = drop);
    catalogue = createCatalogue(shop.payload, {
      currency: "EUR",
      rate: 1,
      currencies: ["EUR"],
    });
    // Reverse insertion order with tied titles and timestamps makes the final sort key observable.
    await env.DATABASE.prepare(`WITH RECURSIVE seq(n) AS (SELECT 121 UNION ALL SELECT n-1 FROM seq WHERE n>1)
    INSERT INTO pieces (id,slug,title,state,drop_id,size_label,condition,price,cost,created_at)
    SELECT printf('piece-%03d',n),printf('piece-%03d',n),'Jacket','available',?,'M','good',8500,2000,'2027-01-01T10:00:00.000Z' FROM seq`)
      .bind(drop.id)
      .run();
    await env.DATABASE.prepare(`INSERT INTO pieces (id,slug,title,state,drop_id,size_label,condition,price,cost)
      VALUES ('draft','draft','Hidden','draft',?,'M','good',2000,500),
      ('scheduled','scheduled','Upcoming','scheduled',NULL,'L','good',2000,500),
      ('sold','sold','Sold','sold',NULL,'L','good',2000,500),
      ('retired','retired','Retired','retired',NULL,'L','good',2000,500),
      ('held','held','Reserved','held',NULL,'L','good',2000,500)`)
      .bind(drop.id)
      .run();
  });

  it.each(["catalogue", "drop"])(
    "reaches all 121 matching Pieces in the %s",
    async (source) => {
      const pages = await Promise.all(
        [1, 2, 3, 4, 5, 6].map(async (page) =>
          source === "drop"
            ? await catalogue.drop(slug, page)
            : await catalogue.browse({ size: "M", page })
        )
      );

      expect(pages[0].pagination).toStrictEqual({
        page: 1,
        totalPages: 6,
        totalPieces: 121,
      });
      expect(pages[5].pieces).toHaveLength(1);
      expect(
        pages.flatMap((result) => result.pieces.map((piece) => piece.id))
      ).toStrictEqual(ids);
    }
  );

  it("keeps the Cart and a single Piece independent of page size", async () => {
    const selected = ids.slice(-50);
    const cart = await catalogue.cart(selected);
    const detail = await catalogue.piece("piece-121");

    expect(cart.pieces.map((item) => item.id)).toStrictEqual(selected);
    expect(detail.piece.id).toBe("piece-121");
    expect(detail.piece).not.toHaveProperty("cost");
    await expect(catalogue.cart([])).resolves.toMatchObject({ pieces: [] });
  });

  it("excludes Drafts from exact lookups as well as pages", async () => {
    await expect(catalogue.piece("draft")).rejects.toMatchObject({
      isNotFound: true,
    });
    await expect(catalogue.cart(["draft"])).resolves.toMatchObject({
      pieces: [],
    });
  });

  it("counts only visible matches and hides archive prices", async () => {
    const regular = await catalogue.browse({ size: "L" });
    const archive = await catalogue.browse({ size: "L", archive: true });

    expect(regular.pagination.totalPieces).toBe(1);
    expect(regular.pieces).toMatchObject([{ id: "held", reserved: true }]);
    expect(archive.pagination.totalPieces).toBe(2);
    expect(archive.pieces).toStrictEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "sold",
          price: null,
          previousPrice: null,
        }),
        expect.objectContaining({
          id: "retired",
          price: null,
          previousPrice: null,
        }),
      ])
    );
  });

  it("returns an empty page with the current totals when the requested page no longer exists", async () => {
    const result = await catalogue.browse({ size: "M", page: 7 });

    expect(result.pagination).toStrictEqual({
      page: 7,
      totalPages: 6,
      totalPieces: 121,
    });
    expect(result.pieces).toHaveLength(0);
  });

  it("announces the next unreleased Drop and counts only listed Pieces", async () => {
    const shell = await catalogue.shell();

    // The 121 Available Pieces and the Held one
    expect(shell.piecesOnLine).toBe(122);
    expect(shell.nextDrop).toMatchObject({ slug, releasedAt: null });
  });

  it("does not broaden an unknown Category to the whole catalogue", async () => {
    const result = await catalogue.browse({ category: "unknown" });

    expect(result.pagination.totalPieces).toBe(0);
  });
});
