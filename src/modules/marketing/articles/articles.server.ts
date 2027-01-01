import type { BasePayload } from "payload";

import { pageNotFound } from "@/lib/not-found";
import { relationId } from "@/lib/relations";
import { asVisitor } from "@/lib/visitor.access";
import {
  categoryAndDescendants,
  categoryTree,
} from "@/modules/ecommerce/catalogue/category-tree";
import { piecesById } from "@/modules/ecommerce/catalogue/piece-lists.server";
import { pieceViews } from "@/modules/ecommerce/catalogue/piece-view.server";
import type { Currency } from "@/modules/ecommerce/pricing/currencies";
import {
  AN_HOUR,
  FIVE_MINUTES,
  keep,
} from "@/modules/system/kept-data/kept-data.server";
import { readPageMeta } from "@/modules/system/site/page-meta.server";
import type { Article, ArticlesSelect } from "@/payload-types";

import { referencedIds } from "./article-content";
import type {
  ArticlePhoto,
  ArticleReferences,
  LinkedPage,
} from "./article-content";
import type { JournalSearch } from "./articles.schema";

const PAGE_SIZE = 12;

/** How many other Articles an Article's page shows. */
const MORE_ARTICLES = 3;

const SUMMARY_FIELDS = {
  title: true,
  slug: true,
  excerpt: true,
  cover: true,
  category: true,
  publishedAt: true,
} as const satisfies ArticlesSelect;

type SummaryDoc = Pick<Article, "id" | keyof typeof SUMMARY_FIELDS>;

/** An Article as the Journal lists it. */
export interface ArticleSummary {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  cover: ArticlePhoto | null;
  category: { slug: string; name: string } | null;
  publishedAt: string | null;
}

/** A summary that only knows its category's ID, as categories change on their own. */
type KeptSummary = Omit<ArticleSummary, "category"> & {
  categoryId: string | undefined;
};

// Newest first. Articles published at the same moment share a date, so the ID decides.
const NEWEST = ["-publishedAt", "id"];

const linksTo = (
  to: LinkedPage["to"],
  docs: readonly { id: string; slug: string }[]
) => docs.map(({ id, slug }): [string, LinkedPage] => [id, { to, slug }]);

// Payload writes the IDs into the query itself, and D1 refuses one over 100 KB
const PHOTOS_PER_QUERY = 500;

async function photosById(
  payload: BasePayload,
  ids: readonly string[]
): Promise<Map<string, ArticlePhoto>> {
  const batches = Array.from(
    { length: Math.ceil(ids.length / PHOTOS_PER_QUERY) },
    (_, index) =>
      ids.slice(index * PHOTOS_PER_QUERY, (index + 1) * PHOTOS_PER_QUERY)
  );

  const found = await Promise.all(
    batches.map(async (batch) => {
      const { docs } = await payload.find({
        collection: "images",
        where: { id: { in: batch } },
        depth: 0,
        pagination: false,
        ...asVisitor,
      });

      return docs;
    })
  );

  return new Map(
    found
      .flat()
      .flatMap(({ id, url, alt, width, height }) =>
        url === null || url === undefined
          ? []
          : [[id, { url, alt, width: width ?? null, height: height ?? null }]]
      )
  );
}

async function summaries(
  payload: BasePayload,
  docs: readonly SummaryDoc[]
): Promise<KeptSummary[]> {
  const photos = await photosById(
    payload,
    docs.flatMap(({ cover }) => relationId(cover) ?? [])
  );

  return docs.map((doc) => ({
    id: doc.id,
    slug: doc.slug,
    title: doc.title,
    excerpt: doc.excerpt,
    cover: photos.get(relationId(doc.cover) ?? "") ?? null,
    categoryId: relationId(doc.category),
    publishedAt: doc.publishedAt ?? null,
  }));
}

/**
 * Everything an Article's page shows apart from its Pieces, which are always read fresh. Links
 * lead only to Articles and Drops a visitor can open.
 */
async function readArticle(
  payload: BasePayload,
  slug: string,
  access: { draft?: boolean; overrideAccess: boolean }
) {
  const { docs } = await payload.find({
    collection: "articles",
    where: { slug: { equals: slug } },
    select: { ...SUMMARY_FIELDS, content: true, meta: true, updatedAt: true },
    depth: 0,
    limit: 1,
    pagination: false,
    ...access,
  });

  const [doc] = docs;

  if (doc === undefined) {
    pageNotFound();
  }

  const ids = referencedIds(doc.content);

  const [[summary], photos, articles, drops, meta] = await Promise.all([
    summaries(payload, [doc]),
    photosById(payload, ids.images),
    ids.articles.length === 0
      ? []
      : payload
          .find({
            collection: "articles",
            where: { id: { in: ids.articles } },
            select: { slug: true },
            depth: 0,
            pagination: false,
            ...asVisitor,
          })
          .then((found) => found.docs),
    ids.drops.length === 0
      ? []
      : payload
          .find({
            collection: "drops",
            where: { id: { in: ids.drops } },
            select: { slug: true },
            depth: 0,
            pagination: false,
            ...asVisitor,
          })
          .then((found) => found.docs),
    readPageMeta(payload, doc.meta),
  ]);

  return {
    summary,
    content: doc.content,
    pieceIds: ids.pieces,
    photos: Object.fromEntries(photos),
    links: [
      ...linksTo("/journal/$slug", articles),
      ...linksTo("/drops/$slug", drops),
    ],
    meta,
    updatedAt: doc.updatedAt,
  };
}

const keptCategories = keep(
  { of: ["article-categories"], atMost: AN_HOUR },
  async (payload) => {
    const { docs } = await payload.find({
      collection: "article-categories",
      select: { name: true, slug: true, parent: true },
      depth: 0,
      pagination: false,
      sort: "name",
      ...asVisitor,
    });

    return docs;
  }
);

// Not for an hour, as an Article dated later appears without anyone changing it

/** Every Article a visitor may read, newest first. */
const keptSummaries = keep(
  { of: ["articles"], atMost: FIVE_MINUTES },
  async (payload) => {
    const { docs } = await payload.find({
      collection: "articles",
      select: SUMMARY_FIELDS,
      depth: 0,
      sort: NEWEST,
      pagination: false,
      ...asVisitor,
    });

    return await summaries(payload, docs);
  }
);

const keptArticle = keep(
  { of: ["articles"], atMost: FIVE_MINUTES, entries: 50 },
  async (payload, slug: string) => await readArticle(payload, slug, asVisitor)
);

/** The Pieces an Article mentions, in order. None once it is gone. */
const keptPieceIds = keep(
  { of: ["articles"], atMost: FIVE_MINUTES },
  async (payload, id: string) => {
    const {
      docs: [doc],
    } = await payload.find({
      collection: "articles",
      where: { id: { equals: id } },
      select: { content: true },
      depth: 0,
      limit: 1,
      pagination: false,
      ...asVisitor,
    });

    return referencedIds(doc?.content).pieces;
  }
);

/**
 * What Customers may read of the Journal. As in the catalogue, every read is a visitor's, so
 * Payload's access rules keep drafts, Articles dated later and Draft Pieces out. The one exception
 * is `preview`, which only a Staff request may ask for.
 */
export function createJournal(
  payload: BasePayload,
  pricing: { currency: Currency; rate: number }
) {
  /** Names the category of each Article. */
  async function withCategories(
    listed: readonly KeptSummary[]
  ): Promise<ArticleSummary[]> {
    const categories = await keptCategories(payload);

    return listed.map(({ categoryId, ...summary }) => {
      const category = categories.find(({ id }) => id === categoryId);

      return {
        ...summary,
        category:
          category === undefined
            ? null
            : { slug: category.slug, name: category.name },
      };
    });
  }

  async function browse({ category, page = 1 }: JournalSearch) {
    const [categories, all] = await Promise.all([
      keptCategories(payload),
      keptSummaries(payload),
    ]);

    // A category includes every one under it. An unknown one matches nothing.
    const shown =
      category === undefined
        ? undefined
        : new Set(
            categoryAndDescendants(
              categories,
              categories.find(({ slug }) => slug === category)?.id ?? ""
            )
          );

    const matches = all.filter(
      ({ categoryId }) =>
        shown === undefined ||
        (categoryId !== undefined && shown.has(categoryId))
    );

    return {
      articles: await withCategories(
        matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
      ),
      categories: categoryTree(categories),
      pagination: {
        page,
        totalPages: Math.max(1, Math.ceil(matches.length / PAGE_SIZE)),
        total: matches.length,
      },
    };
  }

  /** Editors curate the homepage by ordering the Pieces in the latest Worn Now Article. */
  async function coverStory() {
    const [categories, all] = await Promise.all([
      keptCategories(payload),
      keptSummaries(payload),
    ]);

    const edit = categories.find(({ slug }) => slug === "worn-now");

    const featured =
      edit === undefined
        ? undefined
        : all.find(({ categoryId }) => categoryId === edit.id);

    const story = featured ?? all.at(0);

    if (story === undefined) {
      return null;
    }

    const [[summary], pieceIds] = await Promise.all([
      withCategories([story]),
      keptPieceIds(payload, story.id),
    ]);

    return { summary, curated: featured !== undefined, pieceIds };
  }

  async function article(
    slug: string,
    { preview = false }: { preview?: boolean } = {}
  ) {
    const [found, all] = await Promise.all([
      preview
        ? readArticle(payload, slug, { draft: true, overrideAccess: true })
        : keptArticle(payload, slug),
      keptSummaries(payload),
    ]);

    const others = all
      .filter(({ id }) => id !== found.summary.id)
      .slice(0, MORE_ARTICLES);

    const [[summary, ...more], pieces] = await Promise.all([
      withCategories([found.summary, ...others]),
      piecesById(payload, found.pieceIds).then(
        async (docs) => await pieceViews(payload, docs, pricing)
      ),
    ]);

    const references: ArticleReferences = {
      pieces: Object.fromEntries(pieces.map((piece) => [piece.id, piece])),
      photos: found.photos,
      links: Object.fromEntries([
        ...linksTo("/pieces/$slug", pieces),
        ...found.links,
      ]),
    };

    return {
      article: summary,
      content: found.content,
      references,
      more,
      meta: found.meta,
      updatedAt: found.updatedAt,
    };
  }

  return { browse, article, coverStory };
}
