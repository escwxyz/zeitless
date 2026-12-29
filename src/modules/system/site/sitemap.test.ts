import { beforeAll, describe, expect, it } from "vite-plus/test";

import { articleContent, paragraph, text } from "@/endpoints/seed/articles";
import { relationId } from "@/lib/relations";
import { DAY, openShop, seedDrop, seedPiece } from "@/test/shop";
import type { Shop } from "@/test/shop";

import { robotsTxt } from "./robots";
import { sitemapEntries, sitemapXml } from "./sitemap.server";

let shop: Shop;

const listed = async () => {
  const entries = await sitemapEntries(shop.payload);

  return entries.map(({ path }) => path);
};

describe("The sitemap", () => {
  beforeAll(async () => {
    shop = await openShop();
  });

  it("lists every Piece but Drafts, with its Brand and Drop", async () => {
    const drop = await seedDrop(shop.payload, {
      releaseAt: new Date(Date.now() + DAY).toISOString(),
    });

    const available = await seedPiece(shop.payload);
    const sold = await seedPiece(shop.payload, { state: "sold" });

    const scheduled = await seedPiece(shop.payload, {
      state: "scheduled",
      drop: drop.id,
    });

    const draft = await seedPiece(shop.payload, { state: "draft" });

    const brand = await shop.payload.findByID({
      collection: "brands",
      id: relationId(available.brands[0])!,
      depth: 0,
    });

    const paths = await listed();

    expect(paths).toStrictEqual(
      expect.arrayContaining([
        "/",
        "/shop",
        `/pieces/${available.slug}`,
        `/pieces/${sold.slug}`,
        `/pieces/${scheduled.slug}`,
        `/drops/${drop.slug}`,
        `/brands/${brand.slug}`,
      ])
    );
    expect(paths).not.toContain(`/pieces/${draft.slug}`);
  });

  it("leaves out unpublished Articles and unwritten Legal Pages", async () => {
    const { photos } = await seedPiece(shop.payload);
    const cover = relationId(photos?.[0])!;

    const write = async (
      slug: string,
      status: "draft" | "published",
      publishedAt: number
    ) =>
      await shop.payload.create({
        collection: "articles",
        data: {
          _status: status,
          title: slug,
          slug,
          excerpt: "About it.",
          cover,
          content: articleContent(paragraph(text("Words."))),
          publishedAt: new Date(publishedAt).toISOString(),
        },
        overrideAccess: true,
      });

    await write("out-now", "published", Date.now() - DAY);
    await write("next-week", "published", Date.now() + 7 * DAY);
    await write("unfinished", "draft", Date.now() - DAY);

    const paths = await listed();

    expect(paths).toContain("/journal/out-now");
    expect(paths).not.toContain("/journal/next-week");
    expect(paths).not.toContain("/journal/unfinished");
    expect(paths).not.toContain("/legal/terms");
  });

  it("gives addresses in full", () => {
    expect(
      sitemapXml(
        [
          { path: "/" },
          { path: "/pieces/coat", updatedAt: "2027-01-01T00:00:00.000Z" },
        ],
        "https://shop.example"
      )
    ).toBe(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://shop.example/</loc></url>
  <url><loc>https://shop.example/pieces/coat</loc><lastmod>2027-01-01T00:00:00.000Z</lastmod></url>
</urlset>
`);
  });
});

describe(robotsTxt, () => {
  it("points to the sitemap and keeps crawlers out of the admin panel", () => {
    const lines = robotsTxt("https://shop.example").split("\n");

    expect(lines).toContain("Disallow: /admin");
    expect(lines).toContain("Sitemap: https://shop.example/sitemap.xml");
  });
});
