import type { BasePayload, Where } from "payload";

import { pageNotFound } from "@/lib/not-found";
import { asVisitor } from "@/lib/visitor.access";
import type { Currency } from "@/modules/ecommerce/pricing/currencies";

import type { CatalogueFilters } from "./catalogue.schema";
import { PUBLIC_PIECE_STATES } from "./piece-state";
import { pieceViews } from "./piece-view.server";

const PAGE_SIZE = 24;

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

export function createCatalogue(payload: BasePayload, pricing: Pricing) {
  async function pageOfPieces(
    where: Where,
    sort: "-createdAt" | "title",
    page = 1
  ) {
    const { docs, totalPages, totalDocs } = await payload.find({
      collection: "pieces",
      where,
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

  async function browse(filters: CatalogueFilters) {
    const taxonomy = {
      depth: 0,
      pagination: false,
      sort: "name",
      ...asVisitor,
    } as const;

    const [brands, categories, styles] = await Promise.all([
      payload.find({ collection: "brands", ...taxonomy }),
      payload.find({ collection: "categories", ...taxonomy }),
      payload.find({ collection: "styles", ...taxonomy }),
    ]);

    const category = bySlug(categories.docs, filters.category) ?? "";

    // A Category includes the ones under it
    const categoryIds =
      filters.category === undefined
        ? undefined
        : [
            category,
            ...categories.docs
              .filter(({ parent }) => parent === category)
              .map(({ id }) => id),
          ];

    const visible =
      filters.archive === true
        ? [...PUBLIC_PIECE_STATES]
        : ["available", "held", "scheduled"];

    const results = await pageOfPieces(
      {
        and: [
          { state: { in: visible } },
          ...(filters.brand === undefined
            ? []
            : [{ brands: { in: [bySlug(brands.docs, filters.brand) ?? ""] } }]),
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
      facets: {
        brands: facet(brands.docs),
        categories: facet(categories.docs),
        styles: facet(styles.docs),
      },
    };
  }

  async function browseDrop(slug: string, page?: number) {
    const { docs } = await payload.find({
      collection: "drops",
      where: { slug: { equals: slug } },
      depth: 0,
      limit: 1,
      ...asVisitor,
    });

    const [drop] = docs;

    if (drop === undefined) {
      pageNotFound();
    }

    const results = await pageOfPieces(
      { drop: { equals: drop.id } },
      "title",
      page
    );

    return {
      drop: {
        id: drop.id,
        name: drop.name,
        description: drop.description ?? null,
        releaseAt: drop.releaseAt,
        released: drop.releasedAt !== null && drop.releasedAt !== undefined,
        dropLimit: drop.dropLimit ?? null,
      },
      ...results,
      ...pricing,
    };
  }

  async function piece(slug: string) {
    const { docs } = await payload.find({
      collection: "pieces",
      where: { slug: { equals: slug } },
      depth: 0,
      limit: 1,
      ...asVisitor,
    });

    const [found] = await pieceViews(payload, docs, pricing);

    if (found === undefined) {
      pageNotFound();
    }

    return { piece: found, ...pricing };
  }

  async function cart(ids: string[]) {
    if (ids.length === 0) {
      return { pieces: [], ...pricing };
    }

    const { docs } = await payload.find({
      collection: "pieces",
      where: { id: { in: ids } },
      depth: 0,
      sort: ["-createdAt", "id"],
      pagination: false,
      ...asVisitor,
    });

    return { pieces: await pieceViews(payload, docs, pricing), ...pricing };
  }

  return { browse, drop: browseDrop, piece, cart };
}
