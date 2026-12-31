import type { BasePayload } from "payload";

import { asVisitor } from "@/lib/visitor.access";
import { asCommerce } from "@/modules/ecommerce/commerce/commerce.access";
import type { Currency } from "@/modules/ecommerce/pricing/currencies";
import { previousPrice } from "@/modules/ecommerce/pricing/prices";

import {
  DROP_SUMMARY_FIELDS,
  pieceView,
  PRICED_STATES,
  relatedIds,
} from "./piece-view";
import type {
  DropSummary,
  PieceLookups,
  PieceView,
  PublicPiece,
} from "./piece-view";

export async function namesById(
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
    select: { name: true },
    depth: 0,
    pagination: false,
    ...asVisitor,
  });

  return new Map(docs.map(({ id, name }) => [id, name]));
}

/** Read Staff-only history only for priced Pieces already visible to the visitor. */
async function previousPricesById(
  payload: BasePayload,
  pieces: readonly PublicPiece[]
) {
  const ids = pieces.flatMap(({ id, state }) =>
    PRICED_STATES.has(state) ? [id] : []
  );

  if (ids.length === 0) {
    return new Map<string, number | null>();
  }

  const { docs } = await payload.find({
    collection: "pieces",
    where: { id: { in: ids } },
    select: { priceHistory: true },
    depth: 0,
    pagination: false,
    ...asCommerce,
  });

  return new Map(
    docs.map(({ id, priceHistory }) => [id, previousPrice(priceHistory ?? [])])
  );
}

async function lookups(
  payload: BasePayload,
  pieces: readonly PublicPiece[]
): Promise<PieceLookups> {
  const ids = relatedIds(pieces);

  const [previousPrices, brands, categories, styles, photos, drops] =
    await Promise.all([
      previousPricesById(payload, pieces),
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
            select: DROP_SUMMARY_FIELDS,
            depth: 0,
            pagination: false,
            ...asVisitor,
          }),
    ]);

  return {
    previousPrices,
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
  docs: readonly PublicPiece[],
  { currency, rate }: { currency: Currency; rate: number }
): Promise<PieceView[]> {
  const found = await lookups(payload, docs);

  return docs.map((piece) => pieceView(piece, found, currency, rate));
}
