import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vite-plus/test";

import { openShop, seedDrop } from "@/test/shop";
import type { Shop } from "@/test/shop";

import { readBrand } from "./brand.server";
import { catalogueFilters } from "./catalogue.schema";
import { createCatalogue } from "./catalogue.server";
import { categoryPath } from "./category-tree";

let shop: Shop;
let catalogue: ReturnType<typeof createCatalogue>;
let slug: string;

const ids = Array.from(
  { length: 121 },
  (_, i) => `piece-${String(i + 1).padStart(3, "0")}`
);

describe("Customer catalogue", () => {
  beforeAll(async () => {
    shop = await openShop();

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

  it("announces the next unreleased Drop and excludes Held Pieces from availability", async () => {
    const shell = await catalogue.shell();

    expect(shell.piecesOnLine).toBe(121);
    expect(shell.nextDrop).toMatchObject({ slug, releasedAt: null });
  });

  it("leaves the homepage empty when no Piece has photos or story is published", async () => {
    await expect(catalogue.home()).resolves.toStrictEqual({
      pieces: [],
      story: null,
    });
  });

  it("does not broaden an unknown Category to the whole catalogue", async () => {
    const result = await catalogue.browse({ category: "unknown" });

    expect(result.pagination.totalPieces).toBe(0);
  });

  it("lists a Category's Pieces under every Category above it, and nowhere else", async () => {
    const create = async (name: string, parent?: string) =>
      await shop.payload.create({
        collection: "categories",
        data: { name, slug: name.toLowerCase(), parent },
        overrideAccess: true,
      });

    const outerwear = await create("Outerwear");
    const jackets = await create("Jackets", outerwear.id);
    const parkas = await create("Parkas", jackets.id);

    await create("Bags");
    await env.DATABASE.prepare(
      "UPDATE pieces SET category_id = ? WHERE id = 'held'"
    )
      .bind(parkas.id)
      .run();

    const [top, middle, own, other] = await Promise.all(
      ["outerwear", "jackets", "parkas", "bags"].map(async (category) => {
        const { pieces } = await catalogue.browse({ category });

        return pieces.map(({ id }) => id);
      })
    );

    expect({ top, middle, own, other }).toStrictEqual({
      top: ["held"],
      middle: ["held"],
      own: ["held"],
      other: [],
    });

    const { facets } = await catalogue.shell();
    const { category } = await catalogue.piece("held");

    expect(
      categoryPath(facets.categories, category).map(({ value }) => value)
    ).toStrictEqual(["outerwear", "jackets", "parkas"]);

    expect(facets.categories).toStrictEqual([
      { value: "bags", label: "Bags", children: [] },
      {
        value: "outerwear",
        label: "Outerwear",
        children: [
          {
            value: "jackets",
            label: "Jackets",
            children: [{ value: "parkas", label: "Parkas", children: [] }],
          },
        ],
      },
    ]);

    const { breadcrumbs } = await shop.payload.findByID({
      collection: "categories",
      id: parkas.id,
      depth: 0,
    });

    expect(breadcrumbs?.map(({ label, url }) => [label, url])).toStrictEqual([
      ["Outerwear", "/shop?category=outerwear"],
      ["Jackets", "/shop?category=jackets"],
      ["Parkas", "/shop?category=parkas"],
    ]);

    // A Category can't move under one of its own
    await expect(
      shop.payload.update({
        collection: "categories",
        id: outerwear.id,
        data: { parent: parkas.id },
        overrideAccess: true,
      })
    ).rejects.toThrow(/parent/iu);
  });

  describe("Brand selection", () => {
    beforeAll(async () => {
      const createBrand = async (name: string) =>
        await shop.payload.create({
          collection: "brands",
          data: { name, description: name, slug: name.toLowerCase() },
          overrideAccess: true,
        });

      const first = await createBrand("Alpha");
      const second = await createBrand("Beta");

      const category = await shop.payload.create({
        collection: "categories",
        data: { name: "Shirts", slug: "shirts" },
        overrideAccess: true,
      });

      // Piece 24 is a collaboration at the page boundary. Piece 25 belongs only to Beta.
      await env.DATABASE.prepare(`INSERT INTO pieces_rels ("order", parent_id, path, brands_id)
      SELECT 1, id, 'brands', ? FROM pieces WHERE id BETWEEN 'piece-001' AND 'piece-024' OR id IN ('draft','sold')
      UNION ALL SELECT 2, id, 'brands', ? FROM pieces WHERE id IN ('piece-024','piece-025','retired','scheduled')`)
        .bind(first.id, second.id)
        .run();
      await env.DATABASE.prepare(
        "UPDATE pieces SET category_id = ? WHERE id IN ('piece-024','piece-026')"
      )
        .bind(category.id)
        .run();
    });

    it("returns public introduction fields without requiring a Brand image", async () => {
      await expect(readBrand(shop.payload, "alpha")).resolves.toStrictEqual({
        name: "Alpha",
        description: "Alpha",
        slug: "alpha",
        image: null,
        website: null,
        meta: { title: undefined, description: undefined, image: undefined },
      });
    });

    it("returns a not-found response for a missing Brand", async () => {
      await expect(readBrand(shop.payload, "missing")).rejects.toMatchObject({
        isNotFound: true,
      });
    });

    it("matches any selected Brand and counts a collaboration once across pages", async () => {
      const brand = "alpha,beta";
      const pageOne = await catalogue.browse({ brand });
      const pageTwo = await catalogue.browse({ brand, page: 2 });

      expect(pageOne.pagination.totalPieces).toBe(25);
      expect(pageOne.pieces.map(({ id }) => id)).toStrictEqual(
        ids.slice(0, 24)
      );
      expect(pageTwo.pieces.map(({ id }) => id)).toStrictEqual(["piece-025"]);
    });

    it("intersects Brands with the Category and listing state", async () => {
      const brand = "alpha,beta";
      const shirts = await catalogue.browse({ brand, category: "shirts" });

      expect(shirts.pieces.map(({ id }) => id)).toStrictEqual(["piece-024"]);

      const archive = await catalogue.browse({ brand, archive: true });

      expect(archive.pieces.map(({ id }) => id).toSorted()).toStrictEqual([
        "retired",
        "sold",
      ]);
    });

    it.each(["beta", "unknown,beta"])(
      "matches known Brands in %s",
      async (brand) => {
        const result = await catalogue.browse({ brand });

        expect(result.pieces.map(({ id }) => id)).toStrictEqual([
          "piece-024",
          "piece-025",
        ]);
      }
    );

    it("does not broaden unknown Brands to the whole catalogue", async () => {
      const unknown = await catalogue.browse({ brand: "unknown,missing" });

      expect(unknown.pagination.totalPieces).toBe(0);
    });
  });

  it("drops search params that make no sense and keeps the rest", () => {
    expect(
      catalogueFilters.parse({
        category: "jackets",
        condition: "mint",
        season: "winter",
        page: -1,
        size: 32,
      })
    ).toStrictEqual({
      category: "jackets",
      condition: undefined,
      season: undefined,
      page: undefined,
      size: undefined,
    });
  });
});
