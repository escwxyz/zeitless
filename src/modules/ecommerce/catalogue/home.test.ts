import { beforeAll, describe, expect, it } from "vite-plus/test";

import {
  articleContent,
  mention,
  paragraph,
  piecesBlock,
} from "@/endpoints/seed/articles";
import { relationId } from "@/lib/relations";
import { DAY, openShop, seedPiece } from "@/test/shop";
import type { Shop } from "@/test/shop";

import { createCatalogue } from "./catalogue.server";

let shop: Shop;
let catalogue: ReturnType<typeof createCatalogue>;

describe("The homepage", () => {
  beforeAll(async () => {
    shop = await openShop();
    catalogue = createCatalogue(shop.payload, {
      currency: "USD",
      currencies: ["USD"],
      rate: 2,
    });
  });

  it("uses the latest public article until there is a Worn Now edit, then honours its order and current availability", async () => {
    const { payload } = shop;

    const available = await Promise.all(
      Array.from({ length: 9 }, async () => await seedPiece(payload))
    );

    const sold = await seedPiece(payload, { state: "sold" });
    const draft = await seedPiece(payload, { state: "draft" });
    const held = await seedPiece(payload, { state: "held" });

    const { id: category } = await payload.create({
      overrideAccess: true,
      collection: "article-categories",
      data: { name: "Worn Now", slug: "worn-now" },
    });

    const newest = available.toSorted(
      (a, b) =>
        b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id)
    );

    const [first, second] = newest.slice(-2);

    const article = {
      title: "New in the Journal",
      slug: "new-in-the-journal",
      excerpt: "A story.",
      cover: relationId(first.photos?.[0])!,
      content: articleContent(piecesBlock([first.id])),
      publishedAt: new Date(Date.now() - DAY).toISOString(),
    };

    await payload.create({
      overrideAccess: true,
      collection: "articles",
      data: { ...article, _status: "published" },
    });
    await payload.create({
      overrideAccess: true,
      collection: "articles",
      data: {
        ...article,
        category,
        slug: "next",
        _status: "published",
        publishedAt: new Date(Date.now() + DAY).toISOString(),
      },
    });
    const fallback = await catalogue.home();

    expect(fallback.story?.slug).toBe(article.slug);
    expect(fallback.pieces.map(({ id }) => id)).toStrictEqual(
      newest.slice(0, 7).map(({ id }) => id)
    );

    await payload.create({
      overrideAccess: true,
      collection: "articles",
      data: {
        ...article,
        category,
        slug: "the-edit",
        _status: "published",
        publishedAt: new Date(Date.now() - 2 * DAY).toISOString(),
        content: articleContent(
          paragraph(mention(first.id, "First")),
          piecesBlock([
            draft.id,
            sold.id,
            held.id,
            first.id,
            second.id,
            newest[0].id,
          ])
        ),
      },
    });

    const { story, pieces } = await catalogue.home();

    expect(story).not.toHaveProperty("content");
    expect(story).toMatchObject({
      slug: "the-edit",
      pieces: [
        { id: first.id, price: { currency: "USD", amount: 17_000 } },
        { id: sold.id, price: null },
        { id: held.id, reserved: true },
      ],
    });
    expect(pieces.map(({ id }) => id)).toStrictEqual([
      first.id,
      second.id,
      ...newest.slice(0, 5).map(({ id }) => id),
    ]);
  });
});
