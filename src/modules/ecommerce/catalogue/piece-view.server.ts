import type { BasePayload } from "payload";

import { asVisitor } from "@/lib/visitor.access";
import type { Currency } from "@/modules/ecommerce/pricing/currencies";
import type { Piece } from "@/payload-types";

import { pieceView, relatedIds } from "./piece-view";
import type { DropSummary, PieceLookups, PieceView } from "./piece-view";

async function namesById(
  payload: BasePayload,
  collection: "brands" | "categories" | "styles",
  ids: string[]
): Promise<Map<string, string>> {
  if (ids.length === 0) {
    return new Map();
  }

  const { docs } = await payload.find({
    collection,
    where: { id: { in: ids } },
    depth: 0,
    pagination: false,
    ...asVisitor,
  });

  return new Map(docs.map(({ id, name }) => [id, name]));
}

async function lookups(
  payload: BasePayload,
  pieces: readonly Piece[]
): Promise<PieceLookups> {
  const ids = relatedIds(pieces);

  const [brands, categories, styles, photos, drops] = await Promise.all([
    namesById(payload, "brands", ids.brands),
    namesById(payload, "categories", ids.categories),
    namesById(payload, "styles", ids.styles),
    ids.photos.length === 0
      ? { docs: [] }
      : payload.find({
          collection: "images",
          where: { id: { in: ids.photos } },
          depth: 0,
          pagination: false,
          ...asVisitor,
        }),
    ids.drops.length === 0
      ? { docs: [] }
      : payload.find({
          collection: "drops",
          where: { id: { in: ids.drops } },
          depth: 0,
          pagination: false,
          ...asVisitor,
        }),
  ]);

  return {
    brands,
    categories,
    styles,
    photos: new Map(
      photos.docs.flatMap(({ id, url, alt }) =>
        url === null || url === undefined ? [] : [[id, { url, alt }]]
      )
    ),
    drops: new Map(
      drops.docs.map(
        ({ id, name, slug, releaseAt, releasedAt }): [string, DropSummary] => [
          id,
          { name, slug, releaseAt, releasedAt: releasedAt ?? null },
        ]
      )
    ),
  };
}

export async function pieceViews(
  payload: BasePayload,
  docs: Piece[],
  { currency, rate }: { currency: Currency; rate: number }
): Promise<PieceView[]> {
  const found = await lookups(payload, docs);

  return docs.map((piece) => pieceView(piece, found, currency, rate));
}
