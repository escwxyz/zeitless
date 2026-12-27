import { env } from "cloudflare:workers";
import { createPayloadRequest, getPayload } from "payload";
import type { BasePayload } from "payload";
import { beforeAll, describe, expect, it, vi } from "vite-plus/test";

import * as searchKeywords from "@/migrations/20261227_195001_search_keywords";
import config from "@/payload.config";
import { seedPiece } from "@/test/shop";

import { searchText } from "./search-text";
import { createSearch } from "./search.server";

let payload: BasePayload;
let search: ReturnType<typeof createSearch>;

const asStaff = { overrideAccess: true } as const;

async function brandNamed(name: string, slug: string) {
  const { id } = await payload.create({
    collection: "brands",
    data: { name, slug, description: name },
    ...asStaff,
  });

  return id;
}

/** A Piece in a state, with the title and Brand it is searched by. */
async function piece(
  title: string,
  brand: string,
  state: "available" | "draft" | "sold" = "available"
) {
  const { id } = await seedPiece(payload, { state });

  await payload.update({
    collection: "pieces",
    id,
    data: { title, brands: [brand] },
    ...asStaff,
  });

  return id;
}

const found = async (query: string) => {
  const { pieces } = await search.find(query);

  return pieces.map(({ title }) => title).toSorted();
};

describe("Search", () => {
  beforeAll(async () => {
    payload = await getPayload({ config });
    search = createSearch(payload, { currency: "EUR", rate: 1 });

    const arcteryx = await brandNamed("Arc'teryx", "arcteryx");
    const garcons = await brandNamed("Comme des Garçons", "cdg");

    await piece("Alpha SV Shell", arcteryx);
    await piece("Boiled Wool Blazer", garcons);
    await piece("Sold Shell", arcteryx, "sold");
    await piece("Draft Shell", arcteryx, "draft");
  });

  it("compares text without case, accents or punctuation", () => {
    expect(searchText("  Arc’teryx — GARÇONS, Gore-Tex 32/32 ")).toBe(
      "arcteryx garcons gore tex 32 32"
    );
  });

  it("finds Pieces for sale by title and Brand, needing every word", async () => {
    await expect(found("shell")).resolves.toStrictEqual(["Alpha SV Shell"]);
    await expect(found("ARCTERYX shell")).resolves.toStrictEqual([
      "Alpha SV Shell",
    ]);
    await expect(found("garcons")).resolves.toStrictEqual([
      "Boiled Wool Blazer",
    ]);
    await expect(found("garcons shell")).resolves.toStrictEqual([]);
  });

  it("finds Brands, and suggests Pieces with their Brands for an empty query", async () => {
    await expect(search.find("arc't")).resolves.toMatchObject({
      brands: [{ slug: "arcteryx", name: "Arc'teryx" }],
    });

    const suggested = await search.find(" !");

    expect(suggested.pieces).toHaveLength(2);
    expect(suggested.brands.map(({ slug }) => slug)).toStrictEqual([
      "arcteryx",
      "cdg",
    ]);
  });

  it("reads past the first batch of matches when those are Sold", async () => {
    const brand = await brandNamed("Batch", "batch");
    const wanted = await piece("Parka Wanted", brand);

    await env.DATABASE.batch(
      Array.from({ length: 60 }, (_, i) => [
        env.DATABASE.prepare(
          "INSERT INTO pieces (id, slug, title, state, size_label, condition) VALUES (?, ?, 'Parka', 'sold', 'M', 'good')"
        ).bind(`parka-${i}`, `parka-${i}`),
        env.DATABASE.prepare(
          "INSERT INTO search (id, title, keywords, priority) VALUES (?, 'Parka', 'parka', 1)"
        ).bind(`parka-${i}`),
        env.DATABASE.prepare(
          "INSERT INTO search_rels (parent_id, path, pieces_id) VALUES (?, 'doc', ?)"
        ).bind(`parka-${i}`, `parka-${i}`),
      ]).flat()
    );

    const { pieces } = await search.find("parka");

    expect(pieces.map(({ id }) => id)).toStrictEqual([wanted]);
  });

  it("stops reading matches once it has enough Pieces", async () => {
    // Four batches of 50, each with 20 Pieces for sale
    await env.DATABASE.batch(
      Array.from({ length: 200 }, (_, i) => {
        const id = `anorak-${String(i).padStart(3, "0")}`;

        return [
          env.DATABASE.prepare(
            "INSERT INTO pieces (id, slug, title, state, size_label, condition) VALUES (?, ?, 'Anorak', ?, 'M', 'good')"
          ).bind(id, id, i % 50 < 20 ? "available" : "sold"),
          env.DATABASE.prepare(
            "INSERT INTO search (id, title, keywords, priority, created_at) VALUES (?, 'Anorak', 'anorak', 0, '2026-01-01T00:00:00.000Z')"
          ).bind(id),
          env.DATABASE.prepare(
            "INSERT INTO search_rels (parent_id, path, pieces_id) VALUES (?, 'doc', ?)"
          ).bind(id, id),
        ];
      }).flat()
    );

    const find = vi.spyOn(payload, "find");
    const { pieces } = await search.find("anorak");

    const pages = find.mock.calls.flatMap(([{ collection, page }]) =>
      collection === "search" ? [page] : []
    );

    find.mockRestore();

    expect(pieces).toHaveLength(24);
    expect(Math.max(...pages.map(Number))).toBe(2);
  });

  it("keeps the index itself, which holds Drafts, from Customers", async () => {
    await expect(
      payload.find({ collection: "search", overrideAccess: false })
    ).rejects.toThrow(/not allowed/iu);
  });

  it("rebuilds the index of documents saved before it had keywords", async () => {
    await env.DATABASE.batch(
      [
        "INSERT INTO images (id, alt) VALUES ('cover', 'Cover')",
        "INSERT INTO articles (id, title, slug, excerpt, cover_id, _status, published_at) VALUES ('care', 'Caring for Wool', 'care', 'Wash it cold', 'cover', 'published', '2026-01-01T00:00:00.000Z')",
        "INSERT INTO articles (id, title, slug, excerpt, cover_id, _status) VALUES ('wip', 'Wool Draft', 'wip', 'Later', 'cover', 'draft')",
      ].map((statement) => env.DATABASE.prepare(statement))
    );

    const args = {
      db: payload.db.drizzle,
      payload,
      req: await createPayloadRequest({ payload }),
    };

    await searchKeywords.down(args);
    await searchKeywords.up(args);

    await expect(found("arcteryx shell")).resolves.toStrictEqual([
      "Alpha SV Shell",
    ]);
    await expect(search.find("wool")).resolves.toMatchObject({
      pieces: [{ title: "Boiled Wool Blazer" }],
      articles: [{ slug: "care", title: "Caring for Wool" }],
    });
    await expect(search.find("garcons")).resolves.toMatchObject({
      brands: [{ slug: "cdg" }],
    });

    // Deleting a document takes its place in the index with it
    await env.DATABASE.prepare("DELETE FROM articles WHERE id = 'care'").run();

    await expect(search.find("caring")).resolves.toMatchObject({
      articles: [],
    });
  });
});
