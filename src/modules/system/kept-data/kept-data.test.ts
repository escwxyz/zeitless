import { buildEditorState } from "@payloadcms/richtext-lexical";
import { env } from "cloudflare:workers";
import { afterEach, beforeAll, describe, expect, it, vi } from "vite-plus/test";

import {
  articleContent,
  paragraph,
  piecesBlock,
  text,
} from "@/endpoints/seed/articles";
import { relationId } from "@/lib/relations";
import { createCatalogue } from "@/modules/ecommerce/catalogue/catalogue.server";
import { offeredCurrencies } from "@/modules/ecommerce/pricing/offered-currencies.server";
import {
  shippedCountries,
  shippingRates,
} from "@/modules/ecommerce/shipping/shipping-zones.server";
import { createJournal } from "@/modules/marketing/articles/articles.server";
import { keptChatSettings } from "@/modules/support/settings/chat-settings.server";
import { readLegalPage, readSite } from "@/modules/system/site/site.server";
import type { Imprint, Piece } from "@/payload-types";
import { rowsRead } from "@/test/rows-read";
import {
  customer,
  DAY,
  MINUTE,
  openShop,
  seedPiece,
  seedSettings,
  startedCheckout,
} from "@/test/shop";
import type { Shop } from "@/test/shop";

import { inOneRequest } from "./kept-data.server";

const asStaff = { overrideAccess: true } as const;
const euros = { currency: "EUR", rate: 1 } as const;

let shop: Shop;
let catalogue: ReturnType<typeof createCatalogue>;
let journal: ReturnType<typeof createJournal>;
let piece: Piece;
let zones: Awaited<ReturnType<typeof seedSettings>>;

/** Everything a page's header, footer and filters show, read as one visit. */
const visit = async () =>
  await inOneRequest(async () => {
    const [shell, site, chat, countries, rates, currencies] = await Promise.all(
      [
        catalogue.shell(),
        readSite(shop.payload),
        keptChatSettings(shop.payload),
        shippedCountries(shop.payload),
        shippingRates(shop.payload, euros),
        offeredCurrencies(shop.payload),
      ]
    );

    return {
      ...shell,
      site,
      chat,
      countries: countries.map(({ value }) => value),
      zones: rates.map(({ zone }) => zone),
      currencies,
    };
  });

const brandNames = async () => {
  const { facets } = await visit();

  return facets.brands.map(({ label }) => label);
};

const words = (content: string) => articleContent(paragraph(text(content)));

const write = async (
  slug: string,
  content = words("Words."),
  publishedAt = new Date(Date.now() - DAY)
) =>
  await shop.payload.create({
    collection: "articles",
    data: {
      _status: "published",
      title: slug,
      slug,
      excerpt: "About it.",
      cover: relationId(piece.photos?.[0])!,
      content,
      publishedAt: publishedAt.toISOString(),
    },
    ...asStaff,
  });

const listed = async () => {
  const { articles } = await inOneRequest(async () => await journal.browse({}));

  return articles.map(({ slug }) => slug);
};

/** Lets this much time pass for the shop, but not for the database or the test itself. */
const wait = (ms: number) => {
  vi.useFakeTimers({ now: Date.now() + ms, toFake: ["Date"] });
};

describe("What the storefront keeps in memory", () => {
  beforeAll(async () => {
    shop = await openShop();
    zones = await seedSettings(shop.payload);
    piece = await seedPiece(shop.payload);
    catalogue = createCatalogue(shop.payload, {
      ...euros,
      currencies: ["EUR"],
    });
    journal = createJournal(shop.payload, euros);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("is read from the database once, until something changes", async () => {
    await visit();
    const { queries } = await rowsRead(visit);

    // The versions and the next Drop, which is always read fresh
    expect(queries).toHaveLength(2);
    expect(queries.filter((sql) => sql.includes("data_versions"))).toHaveLength(
      1
    );
  });

  it("shows a new, a renamed and a deleted Brand on the next visit", async () => {
    await brandNames();

    const { id } = await shop.payload.create({
      collection: "brands",
      data: { name: "Alpha", slug: "alpha", description: "A Brand." },
      ...asStaff,
    });

    await expect(brandNames()).resolves.toContain("Alpha");

    await shop.payload.update({
      collection: "brands",
      id,
      data: { name: "Omega" },
      ...asStaff,
    });

    await expect(brandNames()).resolves.toContain("Omega");

    await shop.payload.delete({ collection: "brands", id, ...asStaff });

    await expect(brandNames()).resolves.not.toContain("Omega");
  });

  it("renames a Brand and a Category on every Piece", async () => {
    await catalogue.piece(piece.slug);

    await shop.payload.update({
      collection: "brands",
      id: relationId(piece.brands?.[0])!,
      data: { name: "New Brand" },
      ...asStaff,
    });
    await shop.payload.update({
      collection: "categories",
      id: relationId(piece.category)!,
      data: { name: "New Category" },
      ...asStaff,
    });

    const { piece: seen } = await catalogue.piece(piece.slug);

    expect(seen).toMatchObject({
      brands: ["New Brand"],
      category: "New Category",
    });
  });

  it("shows both of two changes saved at the same moment", async () => {
    await visit();

    await Promise.all(
      ["Gorpcore", "Workwear"].map(
        async (name) =>
          await shop.payload.create({
            collection: "styles",
            data: { name, slug: name.toLowerCase() },
            ...asStaff,
          })
      )
    );

    const { facets } = await visit();

    expect(facets.styles.map(({ label }) => label)).toStrictEqual([
      "Gorpcore",
      "Workwear",
    ]);
  });

  it("follows Shipping Zones, also when only their countries change", async () => {
    const before = await visit();

    expect(before.countries).toContain("FR");

    await shop.payload.update({
      collection: "shipping-zones",
      id: zones.world.id,
      data: { active: false },
      ...asStaff,
    });
    await shop.payload.update({
      collection: "shipping-zones",
      id: zones.eu.id,
      data: { countries: ["NL", "AT"] },
      ...asStaff,
    });

    const after = await visit();

    expect(after.countries).not.toContain("FR");
    expect(after.countries).toContain("NL");
    expect(after.zones).toStrictEqual(["Germany", "EU", "UK"]);

    await shop.payload.update({
      collection: "shipping-zones",
      id: zones.world.id,
      data: { active: true },
      ...asStaff,
    });
  });

  it("follows Exchange Rates, in what is shown and in Checkout", async () => {
    const before = await visit();

    expect(before.currencies.get("USD")).toBe(1.08);

    await shop.payload.update({
      collection: "exchange-rates",
      where: { currency: { equals: "USD" } },
      data: { rate: 2 },
      ...asStaff,
    });

    const after = await visit();
    const bought = await seedPiece(shop.payload, { price: 10_000 });

    await shop.commerce.startCheckout(
      customer(),
      {
        pieces: [bought.id],
        shippingAddress: {
          name: "Sam Sample",
          line1: "Teststraße 2",
          postalCode: "10119",
          city: "Berlin",
          country: "DE",
        },
      },
      "USD"
    );

    expect(after.currencies.get("USD")).toBe(2);
    expect(shop.stripe.sessions.at(-1)).toMatchObject({ currency: "USD" });
    expect(JSON.stringify(shop.stripe.sessions.at(-1))).toContain("20000");
  });

  it("follows the site's and the chat's settings", async () => {
    await expect(visit()).resolves.toMatchObject({ chat: { enabled: false } });

    await shop.payload.updateGlobal({
      slug: "site-settings",
      data: { tagline: "A new one" },
      ...asStaff,
    });
    await shop.payload.updateGlobal({
      slug: "chat-settings",
      data: { enabled: true },
      ...asStaff,
    });

    await expect(visit()).resolves.toMatchObject({
      site: { tagline: "A new one" },
      chat: { enabled: true },
    });
  });

  it("links a Legal Page once it is written, and shows its latest text", async () => {
    await expect(readLegalPage(shop.payload, "imprint")).rejects.toMatchObject({
      isNotFound: true,
    });

    const save = async (title: string) =>
      await shop.payload.updateGlobal({
        slug: "imprint",
        data: {
          title,
          content: buildEditorState<Imprint["content"]>({ text: title }),
        },
        ...asStaff,
      });

    await save("Imprint");

    await expect(visit()).resolves.toMatchObject({
      site: { legalPages: [{ slug: "imprint", title: "Imprint" }] },
    });

    await readLegalPage(shop.payload, "imprint");
    await save("Impressum");

    await expect(readLegalPage(shop.payload, "imprint")).resolves.toMatchObject(
      { title: "Impressum" }
    );
  });

  it("gives every visitor their own currency", async () => {
    const dollars = createCatalogue(shop.payload, {
      currency: "USD",
      rate: 2,
      currencies: ["EUR", "USD"],
    });

    const [inEuros, inDollars] = await Promise.all([
      catalogue.piece(piece.slug),
      dollars.piece(piece.slug),
    ]);

    expect(inEuros.piece.price).toStrictEqual({
      amount: 8500,
      currency: "EUR",
    });
    expect(inDollars.piece.price).toStrictEqual({
      amount: 17_000,
      currency: "USD",
    });
  });

  it("still shows a whole page when the versions can't be read", async () => {
    const before = await visit();
    const prepare = env.DATABASE.prepare.bind(env.DATABASE);

    const spy = vi
      .spyOn(env.DATABASE, "prepare")
      .mockImplementation((sql: string) => {
        if (sql.includes("data_versions")) {
          throw new Error("D1 is unavailable");
        }

        return prepare(sql);
      });

    try {
      await expect(visit()).resolves.toStrictEqual(before);
    } finally {
      spy.mockRestore();
    }
  });

  it("shows an Article when it is published, changed and unpublished", async () => {
    await listed();

    const { id } = await write("story");

    await expect(listed()).resolves.toContain("story");

    await journal.article("story");

    await shop.payload.update({
      collection: "articles",
      id,
      data: { title: "A better story" },
      ...asStaff,
    });

    const changed = await journal.article("story");

    expect(changed.article.title).toBe("A better story");

    await shop.payload.update({
      collection: "articles",
      id,
      data: { _status: "draft" },
      ...asStaff,
    });

    await expect(listed()).resolves.not.toContain("story");
    await expect(journal.article("story")).rejects.toMatchObject({
      isNotFound: true,
    });
  });

  it("shows an Article dated later within five minutes of its time", async () => {
    await write("later", undefined, new Date(Date.now() + MINUTE));

    await expect(listed()).resolves.not.toContain("later");

    wait(6 * MINUTE);

    await expect(listed()).resolves.toContain("later");
    await expect(journal.article("later")).resolves.toMatchObject({
      article: { title: "later" },
    });
  });

  it("shows the Pieces in an Article as they are now", async () => {
    const shown = await seedPiece(shop.payload);
    await write("with-a-piece", articleContent(piecesBlock([shown.id])));

    const before = await journal.article("with-a-piece");

    const { queries } = await rowsRead(
      async () =>
        await inOneRequest(async () => await journal.article("with-a-piece"))
    );

    expect(before.references.pieces[shown.id].buyable).toBeTruthy();
    // Its text is kept
    expect(queries.some((sql) => sql.includes('from "articles"'))).toBeFalsy();

    await startedCheckout(shop, customer(), [shown.id]);

    const after = await journal.article("with-a-piece");

    expect(after.references.pieces[shown.id]).toMatchObject({
      buyable: false,
      reserved: true,
    });
  });

  it("counts Pieces again after five minutes, and lists them at once", async () => {
    const before = await visit();
    const added = await seedPiece(shop.payload);
    const after = await visit();
    const { pieces } = await catalogue.browse({});

    expect(after.piecesOnLine).toBe(before.piecesOnLine);
    expect(pieces.map(({ id }) => id)).toContain(added.id);

    wait(6 * MINUTE);

    await expect(visit()).resolves.toMatchObject({
      piecesOnLine: before.piecesOnLine + 1,
    });
  });
});
