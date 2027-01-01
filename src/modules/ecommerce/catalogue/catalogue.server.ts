import type { BasePayload } from "payload";

import { pageNotFound } from "@/lib/not-found";
import { relationId } from "@/lib/relations";
import { asVisitor } from "@/lib/visitor.access";
import type { Currency } from "@/modules/ecommerce/pricing/currencies";
import { shippingRates } from "@/modules/ecommerce/shipping/shipping-zones.server";
import { createJournal } from "@/modules/marketing/articles/articles.server";
import { readPageMeta } from "@/modules/system/site/page-meta.server";

import { brandSlugs } from "./catalogue.schema";
import type { CatalogueFilters } from "./catalogue.schema";
import { categoryAndDescendants, categoryTree } from "./category-tree";
import {
  countPieces,
  findPieces,
  pageOfPieces,
  piecesById,
} from "./piece-lists.server";
import {
  ARCHIVED_PIECE_STATES,
  LISTED_PIECE_STATES,
  PUBLIC_PIECE_STATES,
} from "./piece-state";
import { DROP_SUMMARY_FIELDS, PIECE_FIELDS } from "./piece-view";
import type { DropSummary, PublicPiece } from "./piece-view";
import { pieceViews } from "./piece-view.server";
import { keptBrands, keptCategories, keptStyles } from "./taxonomy.server";

/** How many other Pieces a Piece's page shows. */
const RELATED_PIECES = 4;

/** The cover and up to six more Pieces. */
const HOME_PIECES = 7;

interface Pricing {
  currency: Currency;
  currencies: Currency[];
  rate: number;
}

const bySlug = (
  docs: readonly { id: string; slug: string }[],
  slug: string | undefined
) => docs.find((doc) => doc.slug === slug)?.id;

const facet = (docs: readonly { slug: string; name: string }[]) =>
  docs.map(({ slug, name }) => ({ value: slug, label: name }));

/**
 * What Customers may see of the shop. Every read is a visitor's, even when Staff are signed in,
 * so Payload's access rules keep Drafts out. The Price history behind a Previous Price is the
 * one exception: see `pieceViews`.
 */
export function createCatalogue(payload: BasePayload, pricing: Pricing) {
  /** Every Brand, Category and Style, and the filter options they make. */
  async function readTaxonomy() {
    const [brands, categories, styles] = await Promise.all([
      keptBrands(payload),
      keptCategories(payload),
      keptStyles(payload),
    ]);

    return {
      brands,
      categories,
      styles,
      facets: {
        brands: facet(brands),
        categories: categoryTree(categories),
        styles: facet(styles),
      },
    };
  }

  /** The Drop to announce: the next one not released yet, even if its time has just come. */
  async function nextDrop(): Promise<DropSummary | null> {
    const { docs } = await payload.find({
      collection: "drops",
      where: { releasedAt: { exists: false } },
      select: DROP_SUMMARY_FIELDS,
      depth: 0,
      sort: "releaseAt",
      limit: 1,
      pagination: false,
      ...asVisitor,
    });

    const [drop] = docs;

    return drop === undefined
      ? null
      : {
          name: drop.name,
          slug: drop.slug,
          releaseAt: drop.releaseAt,
          releasedAt: drop.releasedAt ?? null,
        };
  }

  /** What every page's header, footer, menu and filters show. */
  async function shell() {
    const [{ facets }, piecesOnLine, drop] = await Promise.all([
      readTaxonomy(),
      countPieces(payload, { states: ["available"] }),
      nextDrop(),
    ]);

    return { piecesOnLine, nextDrop: drop, facets, ...pricing };
  }

  async function browse(filters: CatalogueFilters) {
    const { brands, categories, styles, facets } = await readTaxonomy();

    const selectedBrands = new Set(brandSlugs(filters.brand));

    const brandIds = brands
      .filter(({ slug }) => selectedBrands.has(slug))
      .map(({ id }) => id);

    const { docs, pagination } = await pageOfPieces(
      payload,
      {
        states:
          filters.archive === true
            ? ARCHIVED_PIECE_STATES
            : LISTED_PIECE_STATES,
        brandIds: selectedBrands.size === 0 ? undefined : brandIds,
        // An unknown Category or Style matches nothing. A Category includes every one under it.
        categoryIds:
          filters.category === undefined
            ? undefined
            : categoryAndDescendants(
                categories,
                bySlug(categories, filters.category) ?? ""
              ),
        styleId:
          filters.style === undefined
            ? undefined
            : (bySlug(styles, filters.style) ?? ""),
        season:
          filters.season === undefined
            ? undefined
            : {
                year: Number(filters.season.slice(0, 4)),
                half: filters.season.slice(4),
              },
        era: filters.era,
        size: filters.size,
        condition: filters.condition,
        fit: filters.fit,
      },
      "newest",
      filters.page
    );

    return {
      pieces: await pieceViews(payload, docs, pricing),
      pagination,
      ...pricing,
      facets,
    };
  }

  async function browseDrop(slug: string, page?: number) {
    const { docs } = await payload.find({
      collection: "drops",
      where: { slug: { equals: slug } },
      select: {
        ...DROP_SUMMARY_FIELDS,
        description: true,
        dropLimit: true,
        meta: true,
      },
      depth: 0,
      limit: 1,
      pagination: false,
      ...asVisitor,
    });

    const [drop] = docs;

    if (drop === undefined) {
      pageNotFound();
    }

    const [{ docs: pieces, pagination }, meta] = await Promise.all([
      pageOfPieces(
        payload,
        { states: PUBLIC_PIECE_STATES, dropId: drop.id },
        "title",
        page
      ),
      readPageMeta(payload, drop.meta),
    ]);

    return {
      drop: {
        id: drop.id,
        name: drop.name,
        description: drop.description ?? null,
        releaseAt: drop.releaseAt,
        released: drop.releasedAt !== null && drop.releasedAt !== undefined,
        dropLimit: drop.dropLimit ?? null,
      },
      meta,
      pieces: await pieceViews(payload, pieces, pricing),
      pagination,
      ...pricing,
    };
  }

  /**
   * Other listed Pieces in a Piece's first Style, newest first, and that Style's filter value for
   * linking to the rest. From the whole catalogue when the Piece has no Style.
   */
  async function moreLike({ id, styles }: PublicPiece) {
    const styleId = relationId(styles?.[0]);

    const [docs, known] = await Promise.all([
      findPieces(
        payload,
        { states: LISTED_PIECE_STATES, styleId, exceptId: id },
        { order: "newest", limit: RELATED_PIECES }
      ),
      keptStyles(payload),
    ]);

    return {
      style: known.find((style) => style.id === styleId)?.slug,
      pieces: await pieceViews(payload, docs, pricing),
    };
  }

  /** The filter value of a Piece's Category, for linking to it and the ones above it. */
  async function categoryOf({ category }: PublicPiece) {
    const id = relationId(category);

    const categories = await keptCategories(payload);

    return categories.find((doc) => doc.id === id)?.slug;
  }

  async function piece(slug: string) {
    const { docs } = await payload.find({
      collection: "pieces",
      where: { slug: { equals: slug } },
      select: { ...PIECE_FIELDS, meta: true },
      depth: 0,
      limit: 1,
      pagination: false,
      ...asVisitor,
    });

    const [doc] = docs;

    if (doc === undefined) {
      pageNotFound();
    }

    const [[found], category, more, rates, meta] = await Promise.all([
      pieceViews(payload, [doc], pricing),
      categoryOf(doc),
      moreLike(doc),
      shippingRates(payload, pricing),
      readPageMeta(payload, doc.meta),
    ]);

    return {
      piece: found,
      category,
      more,
      shippingRates: rates,
      meta,
      ...pricing,
    };
  }

  async function cart(ids: string[]) {
    return {
      pieces: await pieceViews(
        payload,
        await piecesById(payload, ids),
        pricing
      ),
      ...pricing,
    };
  }

  async function home() {
    const [story, docs] = await Promise.all([
      createJournal(payload, pricing).coverStory(),
      findPieces(
        payload,
        { states: ["available"] },
        { order: "newest", limit: HOME_PIECES }
      ),
    ]);

    // Resolve shared photos, prices and Brands once, even when the Article features new arrivals.
    const ids = story?.pieceIds ?? [];
    const latest = new Set(docs.map(({ id }) => id));

    const others = await piecesById(
      payload,
      ids.filter((id) => !latest.has(id))
    );

    const views = await pieceViews(payload, [...docs, ...others], pricing);
    const byId = new Map(views.map((view) => [view.id, view]));
    const mentioned = ids.flatMap((id) => byId.get(id) ?? []);

    const order =
      story?.curated === true ? new Set([...ids, ...latest]) : latest;

    const pieces = [...order].flatMap((id) => {
      const view = byId.get(id);

      return view?.buyable === true && view.photos.length > 0 ? [view] : [];
    });

    return {
      pieces: pieces.slice(0, HOME_PIECES),
      story:
        story === null
          ? null
          : { ...story.summary, pieces: mentioned.slice(0, 3) },
    };
  }

  return { shell, browse, drop: browseDrop, piece, cart, home };
}
