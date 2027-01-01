import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vite-plus/test";

import { relationId } from "@/lib/relations";
import { inOneRequest } from "@/modules/system/kept-data/kept-data.server";
import { createSearch } from "@/modules/system/search/search.server";
import { rowsRead } from "@/test/rows-read";
import {
  customer,
  openShop,
  runCron,
  seedPiece,
  seedSettings,
  startedCheckout,
} from "@/test/shop";
import type { Shop } from "@/test/shop";

import type { CatalogueFilters } from "./catalogue.schema";
import { createCatalogue } from "./catalogue.server";

const PIECES = 1000;
const BRANDS = 150;
const STYLES = 30;
const CHECKOUTS = 1500;

let shop: Shop;
let catalogue: ReturnType<typeof createCatalogue>;

const numbers = (count: number) =>
  `WITH RECURSIVE seq(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM seq WHERE n < ${count})`;

/** One Piece an hour, of which every 20 hold 6 Available, 13 Sold and 1 Retired. */
async function fillShop() {
  const { photos } = await seedPiece(shop.payload, { state: "retired" });
  const photo = relationId(photos?.[0]);

  const related = (path: string, column: string, value: string) =>
    `${numbers(PIECES)} INSERT INTO pieces_rels ("order", parent_id, path, ${column})
     SELECT 1, 'p' || n, '${path}', ${value} FROM seq`;

  await env.DATABASE.batch(
    [
      `${numbers(BRANDS)} INSERT INTO brands (id, name, slug, description)
       SELECT 'b' || n, 'Brand ' || n, 'brand-' || n, 'A Brand.' FROM seq`,
      `${numbers(STYLES)} INSERT INTO styles (id, name, slug)
       SELECT 's' || n, 'Style ' || n, 'style-' || n FROM seq`,
      `${numbers(PIECES)} INSERT INTO pieces (id, slug, title, state, size_label, condition, price, cost, created_at)
       SELECT 'p' || n, 'piece-' || n, 'Jacket ' || n,
         CASE WHEN n % 20 < 6 THEN 'available' WHEN n % 20 = 6 THEN 'retired' ELSE 'sold' END,
         'M', 'good', 8500, 2000,
         strftime('%Y-%m-%dT%H:%M:%fZ', '2026-01-01', '+' || n || ' hours') FROM seq`,
      related("brands", "brands_id", `'b' || (n % ${BRANDS} + 1)`),
      related("styles", "styles_id", `'s' || (n % ${STYLES} + 1)`),
      related("photos", "images_id", `'${photo}'`),
      "PRAGMA optimize",
    ].map((sql) => env.DATABASE.prepare(sql))
  );
}

/** What a page costs a visitor when the data that rarely changes is already in memory. */
async function costOf(page: () => Promise<object>) {
  const open = async () =>
    await inOneRequest(
      async () => await Promise.all([catalogue.shell(), page()])
    );

  await open();

  const { rows, queries } = await rowsRead(open);

  expect(queries.filter((sql) => sql.includes("data_versions"))).toHaveLength(
    1
  );
  expect(queries.filter((sql) => /count\(/iu.test(sql))).toStrictEqual([]);

  return rows;
}

const idsOf = async (filters: CatalogueFilters) => {
  const { pieces, pagination } = await catalogue.browse(filters);

  return { ids: pieces.map(({ id }) => id), total: pagination.totalPieces };
};

/** The newest Available Pieces whose number leaves `rest` when divided by `by`. */
const newestOf = (by: number, rest: number) =>
  Array.from({ length: PIECES }, (_, index) => PIECES - index)
    .filter((n) => n % 20 < 6 && n % by === rest)
    .map((n) => `p${n}`);

describe("How much of the database a page reads", () => {
  beforeAll(async () => {
    shop = await openShop();
    await seedSettings(shop.payload);
    await fillShop();
    catalogue = createCatalogue(shop.payload, {
      currency: "EUR",
      rate: 1,
      currencies: ["EUR"],
    });
  });

  // Before, with the same 1,000 Pieces: 5,143 for Home, 1,723 for the Shop, 5,359 for one Brand
  // and 3,613 for a Piece
  it.each([
    { page: "Home", most: 250, read: async () => await catalogue.home() },
    {
      page: "the Shop",
      most: 600,
      read: async () => await catalogue.browse({}),
    },
    {
      page: "its third page",
      most: 800,
      read: async () => await catalogue.browse({ page: 3 }),
    },
    {
      page: "the Archive",
      most: 500,
      read: async () => await catalogue.browse({ archive: true }),
    },
    {
      page: "a Brand",
      most: 150,
      read: async () => await catalogue.browse({ brand: "brand-2" }),
    },
    {
      page: "a Style",
      most: 450,
      read: async () => await catalogue.browse({ style: "style-2" }),
    },
    {
      page: "a Piece",
      most: 300,
      read: async () => await catalogue.piece("piece-1"),
    },
  ])("reads at most $most rows for $page", async ({ most, read }) => {
    await expect(costOf(read)).resolves.toBeLessThanOrEqual(most);
  });

  it("finds a Brand's and a Style's Pieces, newest first", async () => {
    const ofBrand = newestOf(BRANDS, 1);
    const ofStyle = newestOf(STYLES, 1);

    await expect(idsOf({ brand: "brand-2" })).resolves.toStrictEqual({
      ids: ofBrand,
      total: ofBrand.length,
    });
    await expect(idsOf({ style: "style-2" })).resolves.toStrictEqual({
      ids: ofStyle.slice(0, 24),
      total: ofStyle.length,
    });
    // A Brand's Pieces all share its Style here
    await expect(
      idsOf({ brand: "brand-2", style: "style-2" })
    ).resolves.toMatchObject({ ids: ofBrand });
    await expect(
      idsOf({ brand: "brand-2", style: "style-3" })
    ).resolves.toMatchObject({ ids: [] });
  });

  it("searches without counting", async () => {
    const search = createSearch(shop.payload, { currency: "EUR", rate: 1 });

    const { queries } = await rowsRead(async () => {
      await search.find("");
      await search.find("jacket");
    });

    expect(queries.filter((sql) => /count\(/iu.test(sql))).toStrictEqual([]);
  });

  it("doesn't go through past Checkouts every minute", async () => {
    const piece = await seedPiece(shop.payload);
    const who = customer();
    const { checkoutId } = await startedCheckout(shop, who, [piece.id]);

    await shop.commerce.abandonCheckout(checkoutId);

    // Five hours apart, and ended in each of the ways a Checkout can
    const at =
      "strftime('%Y-%m-%dT%H:%M:%fZ', '2026-01-01', '+' || (n * 5) || ' hours')";

    const changed = new Map([
      ["id", "'c' || n"],
      ["stripe_session_id", "'cs_' || n"],
      [
        "state",
        "CASE n % 3 WHEN 0 THEN 'completed' WHEN 1 THEN 'abandoned' ELSE 'expired' END",
      ],
      ["created_at", at],
      ["updated_at", at],
      ["hold_expires_at", at],
      ["released_at", at],
    ]);

    const { results } = await env.DATABASE.prepare(
      "SELECT name FROM pragma_table_info('checkouts')"
    ).all<{ name: string }>();

    const names = results.map(({ name }) => name);

    await env.DATABASE.prepare(
      `${numbers(CHECKOUTS)} INSERT INTO checkouts (${names.join(", ")})
       SELECT ${names.map((name) => changed.get(name) ?? name).join(", ")} FROM seq, checkouts WHERE checkouts.id = ?`
    )
      .bind(checkoutId)
      .run();

    const everyMinute = async () => {
      const { rows } = await rowsRead(async () => {
        await runCron(shop);
      });

      return rows;
    };

    await expect(everyMinute()).resolves.toBeLessThan(100);

    // As after a deploy, which refreshes what SQLite knows of the tables
    await env.DATABASE.prepare("PRAGMA optimize").run();

    await expect(everyMinute()).resolves.toBeLessThan(100);
  });
});
