import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vite-plus/test";

import {
  articleContent,
  mention,
  pageLink,
  paragraph,
  photo,
  piecesBlock,
  text,
} from "@/endpoints/seed/articles";
import { relationId } from "@/lib/relations";
import { asVisitor } from "@/lib/visitor.access";
import { raiseVersion } from "@/modules/system/kept-data/data-versions.hook";
import type { Article } from "@/payload-types";
import { DAY, openShop, seedDrop, seedPiece } from "@/test/shop";
import type { Shop } from "@/test/shop";

import { createJournal } from "./articles.server";

const asStaff = { overrideAccess: true } as const;

let shop: Shop;
let journal: ReturnType<typeof createJournal>;
let cover: string;

/** An Article published a day ago, unless told otherwise. */
async function write(
  slug: string,
  data: Partial<Pick<Article, "category" | "content" | "publishedAt">> & {
    status?: "draft" | "published";
  } = {}
) {
  const { status = "published", ...rest } = data;

  return await shop.payload.create({
    collection: "articles",
    data: {
      _status: status,
      title: slug,
      slug,
      excerpt: "About it.",
      cover,
      content: articleContent(paragraph(text("Words."))),
      publishedAt: new Date(Date.now() - DAY).toISOString(),
      ...rest,
    },
    ...asStaff,
  });
}

const listed = async (category?: string) => {
  const { articles } = await journal.browse({ category });

  return articles.map(({ slug }) => slug);
};

describe("The Journal", () => {
  beforeAll(async () => {
    shop = await openShop();
    journal = createJournal(shop.payload, { currency: "USD", rate: 2 });

    const { photos } = await seedPiece(shop.payload);
    const [first] = photos ?? [];
    cover = relationId(first)!;
  });

  it("hides drafts and Articles dated later from Customers", async () => {
    await write("out-now");
    await write("unfinished", { status: "draft" });
    await write("next-week", {
      publishedAt: new Date(Date.now() + 7 * DAY).toISOString(),
    });

    const slugs = await listed();

    expect(slugs).toContain("out-now");
    expect(slugs).not.toContain("unfinished");
    expect(slugs).not.toContain("next-week");
    await expect(journal.article("unfinished")).rejects.toMatchObject({
      isNotFound: true,
    });
    await expect(journal.article("next-week")).rejects.toMatchObject({
      isNotFound: true,
    });
  });

  it("dates an Article published without a date", async () => {
    const { publishedAt } = await write("undated", { publishedAt: null });

    expect(publishedAt).toBeTypeOf("string");
    await expect(listed()).resolves.toContain("undated");
  });

  it("keeps changes to a published Article to a preview until they are published", async () => {
    const { id } = await write("edited");

    await shop.payload.update({
      collection: "articles",
      id,
      draft: true,
      data: { title: "Better title", _status: "draft" },
      ...asStaff,
    });

    const seen = await journal.article("edited");
    const previewed = await journal.article("edited", { preview: true });

    expect(seen.article.title).toBe("edited");
    expect(previewed.article.title).toBe("Better title");
  });

  it("keeps versions, which hold drafts, from visitors", async () => {
    await expect(
      shop.payload.findVersions({ collection: "articles", ...asVisitor })
    ).rejects.toThrow("not allowed");
  });

  it("lists a category with the ones under it", async () => {
    const care = await shop.payload.create({
      collection: "article-categories",
      data: { name: "Care", slug: "care" },
      ...asStaff,
    });

    const washing = await shop.payload.create({
      collection: "article-categories",
      data: { name: "Washing", slug: "washing", parent: care.id },
      ...asStaff,
    });

    await write("storing", { category: care.id });
    await write("rinsing", { category: washing.id });

    const inCare = await listed("care");

    expect(inCare.toSorted()).toStrictEqual(["rinsing", "storing"]);
    await expect(listed("washing")).resolves.toStrictEqual(["rinsing"]);
    await expect(listed("nonsense")).resolves.toStrictEqual([]);

    const { breadcrumbs } = await shop.payload.findByID({
      collection: "article-categories",
      id: washing.id,
      depth: 0,
    });

    expect(breadcrumbs?.map(({ label, url }) => [label, url])).toStrictEqual([
      ["Care", "/journal?category=care"],
      ["Washing", "/journal?category=washing"],
    ]);
  });

  it("shows mentioned Pieces as they are now, and never a Draft", async () => {
    const available = await seedPiece(shop.payload, { price: 8500 });
    const sold = await seedPiece(shop.payload, { state: "sold" });
    const draft = await seedPiece(shop.payload, { state: "draft" });

    await write("mentions", {
      content: articleContent(
        paragraph(text("See "), mention(available.id, "this one")),
        piecesBlock([sold.id, draft.id])
      ),
    });

    const {
      references: { pieces },
    } = await journal.article("mentions");

    expect(Object.keys(pieces).toSorted()).toStrictEqual(
      [available.id, sold.id].toSorted()
    );
    expect(pieces[available.id].price).toStrictEqual({
      amount: 17_000,
      currency: "USD",
    });
    expect(pieces[sold.id]).toMatchObject({ state: "sold", price: null });
  });

  it("resolves photos and links, leaving out pages Customers can't open", async () => {
    const drop = await seedDrop(shop.payload, {
      releaseAt: new Date(Date.now() + DAY).toISOString(),
    });

    const open = await write("open");
    const closed = await write("closed", { status: "draft" });

    await write("links", {
      content: articleContent(
        photo(cover),
        paragraph(
          pageLink("drops", drop.id, "a Drop"),
          pageLink("articles", open.id, "an Article"),
          pageLink("articles", closed.id, "a draft")
        )
      ),
    });

    const { references } = await journal.article("links");

    expect(references.links).toStrictEqual({
      [drop.id]: { to: "/drops/$slug", slug: drop.slug },
      [open.id]: { to: "/journal/$slug", slug: "open" },
    });
    expect(references.photos[cover].alt).toBe("A Piece");
  });

  it("lists thousands of Articles, each with its own cover", async () => {
    const count = 3000;
    const numbers = `WITH RECURSIVE seq(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM seq WHERE n < ${count})`;
    // As long as a real ID
    const id = "printf('00000000-0000-4000-8000-%012d', n)";

    await env.DATABASE.batch([
      env.DATABASE.prepare(
        `${numbers} INSERT INTO images (id, alt, filename, url)
         SELECT ${id}, 'Cover ' || n, 'cover-' || n || '.webp', '/cover-' || n || '.webp' FROM seq`
      ),
      env.DATABASE.prepare(
        `${numbers} INSERT INTO articles (id, slug, title, excerpt, cover_id, published_at, _status)
         SELECT 'many-' || n, 'many-' || n, 'Many', 'One of many.', ${id}, '2020-01-01T00:00:00.000Z', 'published' FROM seq`
      ),
    ]);
    await raiseVersion("articles")();

    const { articles, pagination } = await journal.browse({ page: 200 });

    expect(pagination.total).toBeGreaterThan(count);
    expect(articles).toHaveLength(12);
    expect(articles.every((article) => article.cover !== null)).toBeTruthy();
  });
});
