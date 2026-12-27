import type { BasePayload, Where } from "payload";

import { relationId } from "@/lib/relations";
import { asVisitor } from "@/lib/visitor.access";
import { LISTED_PIECE_STATES } from "@/modules/ecommerce/catalogue/piece-state";
import { PIECE_FIELDS } from "@/modules/ecommerce/catalogue/piece-view";
import type { PublicPiece } from "@/modules/ecommerce/catalogue/piece-view";
import { pieceViews } from "@/modules/ecommerce/catalogue/piece-view.server";
import type { Currency } from "@/modules/ecommerce/pricing/currencies";
import type { Search } from "@/payload-types";

import { searchWords } from "./search-text";

const MAX_PIECES = 24;
const MAX_BRANDS = 8;
const MAX_ARTICLES = 4;

/** How many Pieces to suggest before anything is typed. */
const SUGGESTED_PIECES = 8;

// D1 takes at most 100 parameters per query
const BATCH = 50;

type Indexed = Search["doc"]["relationTo"];

/**
 * The shop's search. The index only says which documents match: each is then read as a visitor, so
 * Payload's access rules keep Drafts and unpublished Articles out.
 */
export function createSearch(
  payload: BasePayload,
  pricing: { currency: Currency; rate: number }
) {
  async function matches(
    relationTo: Indexed,
    words: readonly string[],
    page = 1
  ) {
    const { docs, hasNextPage } = await payload.find({
      collection: "search",
      where: {
        and: [
          { "doc.relationTo": { equals: relationTo } },
          ...words.map((word) => ({ keywords: { like: word } })),
        ],
      },
      select: { doc: true },
      depth: 0,
      // Staff can raise a result's priority in the admin
      sort: ["-priority", "-createdAt", "id"],
      limit: BATCH,
      page,
      overrideAccess: true,
    });

    return {
      ids: docs.flatMap(({ doc }) => relationId(doc.value) ?? []),
      hasNextPage,
    };
  }

  async function listedPieces(where: Where, limit: number) {
    const { docs } = await payload.find({
      collection: "pieces",
      where: { and: [{ state: { in: [...LISTED_PIECE_STATES] } }, where] },
      select: PIECE_FIELDS,
      depth: 0,
      sort: ["-createdAt", "id"],
      limit,
      ...asVisitor,
    });

    return docs;
  }

  /** Reads on until there are enough, as many matches may be Sold. */
  async function findPieces(
    words: readonly string[],
    wanted = MAX_PIECES,
    page = 1
  ): Promise<PublicPiece[]> {
    const { ids, hasNextPage } = await matches("pieces", words, page);

    if (ids.length === 0) {
      return [];
    }

    const docs = await listedPieces({ id: { in: ids } }, BATCH);

    const found = ids.flatMap((id) => docs.find((doc) => doc.id === id) ?? []);

    return hasNextPage && found.length < wanted
      ? [
          ...found,
          ...(await findPieces(words, wanted - found.length, page + 1)),
        ]
      : found.slice(0, wanted);
  }

  async function readBrands(ids: readonly string[]) {
    if (ids.length === 0) {
      return [];
    }

    const { docs } = await payload.find({
      collection: "brands",
      where: { id: { in: [...ids] } },
      select: { name: true, slug: true },
      depth: 0,
      sort: "name",
      limit: MAX_BRANDS,
      ...asVisitor,
    });

    return docs.map(({ slug, name }) => ({ slug, name }));
  }

  async function readArticles(where: Where) {
    const { docs } = await payload.find({
      collection: "articles",
      where,
      select: { title: true, slug: true },
      depth: 0,
      sort: ["-publishedAt", "id"],
      limit: MAX_ARTICLES,
      ...asVisitor,
    });

    return docs.map(({ slug, title }) => ({ slug, title }));
  }

  /** The newest Pieces, their Brands and the newest Articles. */
  async function suggestions() {
    const [pieces, articles] = await Promise.all([
      listedPieces({}, SUGGESTED_PIECES),
      readArticles({}),
    ]);

    const brandIds = pieces.flatMap(({ brands }) =>
      (brands ?? []).flatMap((brand) => relationId(brand) ?? [])
    );

    const [views, brands] = await Promise.all([
      pieceViews(payload, pieces, pricing),
      readBrands([...new Set(brandIds)]),
    ]);

    return { pieces: views, brands, articles };
  }

  /** What contains every word of the query, or suggestions when it has none. */
  async function find(query: string) {
    const words = searchWords(query);

    if (words.length === 0) {
      return await suggestions();
    }

    const [pieces, brands, articles] = await Promise.all([
      findPieces(words).then(
        async (docs) => await pieceViews(payload, docs, pricing)
      ),
      matches("brands", words).then(async ({ ids }) => await readBrands(ids)),
      matches("articles", words).then(async ({ ids }) =>
        ids.length === 0 ? [] : await readArticles({ id: { in: ids } })
      ),
    ]);

    return { pieces, brands, articles };
  }

  return { find };
}
