import type { BasePayload, Where } from "payload";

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
import { ARCHIVED_PIECE_STATES, LISTED_PIECE_STATES } from "./piece-state";
import { DROP_SUMMARY_FIELDS, PIECE_FIELDS } from "./piece-view";
import type { DropSummary, PublicPiece } from "./piece-view";
import { pieceViews } from "./piece-view.server";

const PAGE_SIZE = 24;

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
  async function pageOfPieces(
    where: Where,
    sort: "-createdAt" | "title",
    page = 1
  ) {
    const { docs, totalPages, totalDocs } = await payload.find({
      collection: "pieces",
      where,
      select: PIECE_FIELDS,
      depth: 0,
      // Publication timestamps and titles can tie across page boundaries.
      sort: [sort, "id"],
      limit: PAGE_SIZE,
      page,
      ...asVisitor,
    });

    return {
      pieces: await pieceViews(payload, docs, pricing),
      pagination: { page, totalPages, totalPieces: totalDocs },
    };
  }

  /** Every Brand, Category and Style, and the filter options they make. */
  async function readTaxonomy() {
    const options = {
      depth: 0,
      pagination: false,
      sort: "name",
      ...asVisitor,
    } as const;

    const [brands, categories, styles] = await Promise.all([
      payload.find({
        collection: "brands",
        select: { name: true, slug: true },
        ...options,
      }),
      payload.find({
        collection: "categories",
        select: { name: true, slug: true, parent: true },
        ...options,
      }),
      payload.find({
        collection: "styles",
        select: { name: true, slug: true },
        ...options,
      }),
    ]);

    return {
      brands,
      categories,
      styles,
      facets: {
        brands: facet(brands.docs),
        categories: categoryTree(categories.docs),
        styles: facet(styles.docs),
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
    const [{ facets }, { totalDocs }, drop] = await Promise.all([
      readTaxonomy(),
      payload.count({
        collection: "pieces",
        where: { state: { equals: "available" } },
        ...asVisitor,
      }),
      nextDrop(),
    ]);

    return { piecesOnLine: totalDocs, nextDrop: drop, facets, ...pricing };
  }

  async function browse(filters: CatalogueFilters) {
    const { brands, categories, styles, facets } = await readTaxonomy();

    const selectedBrands = new Set(brandSlugs(filters.brand));

    const brandIds = brands.docs
      .filter(({ slug }) => selectedBrands.has(slug))
      .map(({ id }) => id);

    // A Category includes every one under it
    const categoryIds =
      filters.category === undefined
        ? undefined
        : categoryAndDescendants(
            categories.docs,
            bySlug(categories.docs, filters.category) ?? ""
          );

    const visible =
      filters.archive === true ? ARCHIVED_PIECE_STATES : LISTED_PIECE_STATES;

    const results = await pageOfPieces(
      {
        and: [
          { state: { in: [...visible] } },
          ...(selectedBrands.size === 0 ? [] : [{ brands: { in: brandIds } }]),
          ...(categoryIds === undefined
            ? []
            : [{ category: { in: categoryIds } }]),
          ...(filters.style === undefined
            ? []
            : [{ styles: { in: [bySlug(styles.docs, filters.style) ?? ""] } }]),
          ...(filters.season === undefined
            ? []
            : [
                {
                  "season.year": {
                    equals: Number(filters.season.slice(0, 4)),
                  },
                },
                { "season.half": { equals: filters.season.slice(4) } },
              ]),
          ...(filters.era === undefined
            ? []
            : [{ era: { equals: filters.era } }]),
          ...(filters.size === undefined
            ? []
            : [{ sizeLabel: { equals: filters.size } }]),
          ...(filters.condition === undefined
            ? []
            : [{ condition: { equals: filters.condition } }]),
          ...(filters.fit === undefined
            ? []
            : [{ fit: { equals: filters.fit } }]),
        ],
      },
      "-createdAt",
      filters.page
    );

    return {
      ...results,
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
      ...asVisitor,
    });

    const [drop] = docs;

    if (drop === undefined) {
      pageNotFound();
    }

    const [results, meta] = await Promise.all([
      pageOfPieces({ drop: { equals: drop.id } }, "title", page),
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
      ...results,
      ...pricing,
    };
  }

  /**
   * Other listed Pieces in a Piece's first Style, newest first, and that Style's filter value for
   * linking to the rest. From the whole catalogue when the Piece has no Style.
   */
  async function moreLike({ id, styles }: PublicPiece) {
    const styleId = relationId(styles?.[0]);

    const [{ docs }, style] = await Promise.all([
      payload.find({
        collection: "pieces",
        where: {
          and: [
            { id: { not_equals: id } },
            { state: { in: [...LISTED_PIECE_STATES] } },
            ...(styleId === undefined ? [] : [{ styles: { in: [styleId] } }]),
          ],
        },
        select: PIECE_FIELDS,
        depth: 0,
        sort: ["-createdAt", "id"],
        limit: RELATED_PIECES,
        ...asVisitor,
      }),
      styleId === undefined
        ? null
        : payload.findByID({
            collection: "styles",
            id: styleId,
            select: { slug: true },
            depth: 0,
            disableErrors: true,
            ...asVisitor,
          }),
    ]);

    return {
      style: style?.slug,
      pieces: await pieceViews(payload, docs, pricing),
    };
  }

  /** The filter value of a Piece's Category, for linking to it and the ones above it. */
  async function categoryOf({ category }: PublicPiece) {
    const id = relationId(category);

    const doc =
      id === undefined
        ? null
        : await payload.findByID({
            collection: "categories",
            id,
            select: { slug: true },
            depth: 0,
            disableErrors: true,
            ...asVisitor,
          });

    return doc?.slug;
  }

  async function piece(slug: string) {
    const { docs } = await payload.find({
      collection: "pieces",
      where: { slug: { equals: slug } },
      select: { ...PIECE_FIELDS, meta: true },
      depth: 0,
      limit: 1,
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
      shippingRates(payload, pricing, asVisitor),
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

  async function piecesById(ids: string[]) {
    if (ids.length === 0) {
      return [];
    }

    const { docs } = await payload.find({
      collection: "pieces",
      where: { id: { in: ids } },
      select: PIECE_FIELDS,
      depth: 0,
      sort: ["-createdAt", "id"],
      pagination: false,
      ...asVisitor,
    });

    return docs;
  }

  async function cart(ids: string[]) {
    return {
      pieces: await pieceViews(payload, await piecesById(ids), pricing),
      ...pricing,
    };
  }

  async function home() {
    const [story, { docs }] = await Promise.all([
      createJournal(payload, pricing).coverStory(),
      payload.find({
        collection: "pieces",
        where: {
          and: [
            { state: { equals: "available" } },
            { photos: { exists: true } },
          ],
        },
        select: PIECE_FIELDS,
        depth: 0,
        sort: ["-createdAt", "id"],
        limit: HOME_PIECES,
        ...asVisitor,
      }),
    ]);

    // Resolve shared photos, prices and Brands once, even when the Article features new arrivals.
    const ids = story?.pieceIds ?? [];
    const latest = new Set(docs.map(({ id }) => id));
    const others = await piecesById(ids.filter((id) => !latest.has(id)));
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
