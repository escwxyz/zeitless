import { env } from "cloudflare:workers";
import { createPayloadRequest } from "payload";
import { beforeAll, describe, expect, it } from "vite-plus/test";

import * as measurementNames from "@/migrations/20270101_133541_measurement_names";
import { openShop, seedPiece } from "@/test/shop";
import type { Shop } from "@/test/shop";

import { createCatalogue } from "./catalogue.server";

const asStaff = { overrideAccess: true } as const;

let shop: Shop;

const addName = async (name: string) => {
  const { id } = await shop.payload.create({
    collection: "measurement-names",
    data: { name },
    ...asStaff,
  });

  return id;
};

const measuredPiece = async (measurements: { name: string; cm: number }[]) => {
  const { id, slug } = await seedPiece(shop.payload);

  await shop.payload.update({
    collection: "pieces",
    id,
    data: { measurements },
    ...asStaff,
  });

  return { id, slug };
};

/** What a visitor sees of a Piece's measurements. */
const shownOn = async (slug: string) => {
  const { piece } = await createCatalogue(shop.payload, {
    currency: "EUR",
    rate: 1,
    currencies: ["EUR"],
  }).piece(slug);

  return piece.measurements;
};

describe("Measurement Names", () => {
  beforeAll(async () => {
    shop = await openShop();
  });

  it("start with the ones Staff could always choose", async () => {
    const { docs } = await shop.payload.find({
      collection: "measurement-names",
      ...asStaff,
    });

    expect(docs.map(({ name }) => name)).toStrictEqual([
      "Hip",
      "Inseam",
      "Insole",
      "Leg opening",
      "Length",
      "Pit to pit",
      "Rise",
      "Shoulder",
      "Sleeve",
      "Waist",
    ]);
  });

  it("show on a Piece in its own order, and under a new name once renamed", async () => {
    const [brim, crown] = [await addName("Brim"), await addName("Crown")];

    const { slug } = await measuredPiece([
      { name: crown, cm: 11 },
      { name: brim, cm: 6.5 },
    ]);

    await expect(shownOn(slug)).resolves.toStrictEqual([
      { name: "Crown", cm: 11 },
      { name: "Brim", cm: 6.5 },
    ]);

    await shop.payload.update({
      collection: "measurement-names",
      id: brim,
      data: { name: "Brim width" },
      ...asStaff,
    });

    await expect(shownOn(slug)).resolves.toStrictEqual([
      { name: "Crown", cm: 11 },
      { name: "Brim width", cm: 6.5 },
    ]);
  });

  it("can only be deleted while no Piece uses them, and tell Staff why", async () => {
    const [used, unused] = [await addName("Strap"), await addName("Handle")];
    await measuredPiece([{ name: used, cm: 90 }]);

    // The admin panel's list deletes this way
    const { docs, errors } = await shop.payload.delete({
      collection: "measurement-names",
      where: { id: { in: [used, unused] } },
      ...asStaff,
    });

    expect(docs.map(({ id }) => id)).toStrictEqual([unused]);
    expect(errors).toMatchObject([
      {
        id: used,
        isPublic: true,
        message: expect.stringContaining("Pieces (1) use it"),
      },
    ]);
  });

  it("replace the fixed names of Pieces measured before, and turn back into them", async () => {
    const { docs } = await shop.payload.find({
      collection: "measurement-names",
      where: { name: { in: ["Length", "Waist"] } },
      sort: "name",
      ...asStaff,
    });

    const [length, waist] = docs.map(({ id }) => id);

    const { id, slug } = await measuredPiece([
      { name: waist, cm: 42 },
      { name: length, cm: 74 },
    ]);

    const before = await shownOn(slug);

    const args = {
      db: shop.payload.db.drizzle,
      payload: shop.payload,
      req: await createPayloadRequest({ payload: shop.payload }),
    };

    await measurementNames.down(args);

    const { results } = await env.DATABASE.prepare(
      "SELECT name, cm FROM pieces_measurements WHERE _parent_id = ? ORDER BY _order"
    )
      .bind(id)
      .all();

    expect(results).toStrictEqual([
      { name: "Waist", cm: 42 },
      { name: "Length", cm: 74 },
    ]);

    await measurementNames.up(args);

    expect(before).toStrictEqual(results);
    await expect(shownOn(slug)).resolves.toStrictEqual(before);

    const { results: broken } = await env.DATABASE.prepare(
      "PRAGMA foreign_key_check"
    ).all();

    expect(broken).toStrictEqual([]);

    const { docs: names } = await shop.payload.find({
      collection: "measurement-names",
      pagination: false,
      ...asStaff,
    });

    expect(
      names.every(({ id: uuid }) =>
        /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/u.test(
          uuid
        )
      )
    ).toBeTruthy();
  });
});
