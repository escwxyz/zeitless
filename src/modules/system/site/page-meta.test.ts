import { env } from "cloudflare:workers";
import { createPayloadRequest } from "payload";
import type { PayloadRequest } from "payload";
import { beforeAll, describe, expect, it } from "vite-plus/test";

import { relationId } from "@/lib/relations";
import { createCatalogue } from "@/modules/ecommerce/catalogue/catalogue.server";
import type { Piece } from "@/payload-types";
import { openShop, seedPiece } from "@/test/shop";
import type { Shop } from "@/test/shop";

import {
  generateDescription,
  generateImage,
  generateTitle,
  generateURL,
} from "./seo-generate.server";
import { DEFAULT_SITE } from "./site-defaults";

const asStaff = { overrideAccess: true } as const;

let shop: Shop;
let req: PayloadRequest;
let piece: Piece;
let photo: string;

const metaOf = async (slug: string) => {
  const catalogue = createCatalogue(shop.payload, {
    currency: "EUR",
    currencies: ["EUR"],
    rate: 1,
  });

  const { meta } = await catalogue.piece(slug);

  return meta;
};

/** What the plugin passes to every generator, besides the document. */
const form = () => {
  const { config } = shop.payload.collections.pieces;

  return {
    id: piece.id,
    collectionConfig: config,
    collectionSlug: "pieces" as const,
    hasPublishedDoc: false,
    initialState: {},
    preferencesKey: "",
    req,
    title: piece.title,
    versionCount: 0,
  };
};

describe("A Piece's SEO tab", () => {
  beforeAll(async () => {
    shop = await openShop();
    req = await createPayloadRequest({ payload: shop.payload });
    piece = await seedPiece(shop.payload);
    photo = relationId(piece.photos?.[0])!;
  });

  it("says nothing until Staff fill it in", async () => {
    await expect(metaOf(piece.slug)).resolves.toStrictEqual({
      title: undefined,
      description: undefined,
      image: undefined,
    });
  });

  it("reaches the Piece's page, without the texts left blank", async () => {
    const written = await seedPiece(shop.payload);

    await shop.payload.update({
      collection: "pieces",
      id: written.id,
      data: { meta: { title: "Own title", description: " ", image: photo } },
      ...asStaff,
    });

    await expect(metaOf(written.slug)).resolves.toMatchObject({
      title: "Own title",
      description: undefined,
      image: { alt: "A Piece" },
    });
  });

  it("doesn't keep Staff from deleting its image", async () => {
    const { results } = await env.DATABASE.prepare(
      "SELECT on_delete FROM pragma_foreign_key_list('pieces') WHERE \"from\" = 'meta_image_id'"
    ).all();

    expect(results).toStrictEqual([{ on_delete: "SET NULL" }]);
  });

  it("generates its fields from the form", async () => {
    const doc = { ...piece, description: "- warm\n- slim fit" };

    const brand = await shop.payload.findByID({
      collection: "brands",
      id: relationId(piece.brands[0])!,
      ...asStaff,
    });

    await expect(generateTitle({ ...form(), doc })).resolves.toBe(
      `${brand.name} ${piece.title} · ${DEFAULT_SITE.name}`
    );
    await expect(generateDescription({ ...form(), doc })).resolves.toBe(
      "warm, slim fit"
    );
    expect(generateImage({ ...form(), doc })).toBe(photo);
    expect(generateURL({ ...form(), doc })).toBe(
      new URL(`/pieces/${piece.slug}`, env.SHOP_URL).href
    );
  });

  it("describes a Piece without a description by its details", async () => {
    await expect(
      generateDescription({ ...form(), doc: piece })
    ).resolves.toContain("Size M");
  });

  it("generates nothing from an empty form", async () => {
    await expect(generateTitle({ ...form(), doc: {} })).resolves.toBe("");
    expect(generateImage({ ...form(), doc: {} })).toBe("");
    expect(generateURL({ ...form(), doc: {} })).toBe("");
  });
});
