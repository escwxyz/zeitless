import type { BasePayload, Where } from "payload";

import { pageNotFound } from "@/lib/not-found";
import { relationId } from "@/lib/relations";
import { asVisitor } from "@/lib/visitor.access";
import {
  categoryAndDescendants,
  categoryTree,
} from "@/modules/ecommerce/catalogue/category-tree";
import { PIECE_FIELDS } from "@/modules/ecommerce/catalogue/piece-view";
import { pieceViews } from "@/modules/ecommerce/catalogue/piece-view.server";
import type { Currency } from "@/modules/ecommerce/pricing/currencies";
import { readPageMeta } from "@/modules/system/site/page-meta.server";
import type { Article, ArticlesSelect } from "@/payload-types";

import { referencedIds } from "./article-content";
import type {
  ArticleContent,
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

// Newest first. Articles published at the same moment can tie across page boundaries.
const NEWEST = ["-publishedAt", "id"];

const linksTo = (
  to: LinkedPage["to"],
  docs: readonly { id: string; slug: string }[]
) => docs.map(({ id, slug }): [string, LinkedPage] => [id, { to, slug }]);

/**
 * What Customers may read of the Journal. As in the catalogue, every read is a visitor's, so
 * Payload's access rules keep drafts, Articles dated later and Draft Pieces out. The one exception
 * is `preview`, which only a Staff request may ask for.
 */
export function createJournal(
  payload: BasePayload,
  pricing: { currency: Currency; rate: number }
) {
  async function photosById(
    ids: readonly string[]
  ): Promise<Map<string, ArticlePhoto>> {
    if (ids.length === 0) {
      return new Map();
    }

    const { docs } = await payload.find({
      collection: "images",
      where: { id: { in: [...ids] } },
      depth: 0,
      pagination: false,
      ...asVisitor,
    });

    return new Map(
      docs.flatMap(({ id, url, alt, width, height }) =>
        url === null || url === undefined
          ? []
          : [[id, { url, alt, width: width ?? null, height: height ?? null }]]
      )
    );
  }

  async function readCategories() {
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

  async function summaries(
    docs: readonly SummaryDoc[],
    categories: readonly { id: string; name: string; slug: string }[]
  ): Promise<ArticleSummary[]> {
    const photos = await photosById(
      docs.flatMap(({ cover }) => relationId(cover) ?? [])
    );

    return docs.map((doc) => {
      const category = categories.find(
        ({ id }) => id === relationId(doc.category)
      );

      return {
        id: doc.id,
        slug: doc.slug,
        title: doc.title,
        excerpt: doc.excerpt,
        cover: photos.get(relationId(doc.cover) ?? "") ?? null,
        category:
          category === undefined
            ? null
            : { slug: category.slug, name: category.name },
        publishedAt: doc.publishedAt ?? null,
      };
    });
  }

  async function browse({ category, page = 1 }: JournalSearch) {
    const categories = await readCategories();

    // A category includes every one under it. An unknown one matches nothing.
    const where: Where =
      category === undefined
        ? {}
        : {
            category: {
              in: categoryAndDescendants(
                categories,
                categories.find(({ slug }) => slug === category)?.id ?? ""
              ),
            },
          };

    const { docs, totalDocs, totalPages } = await payload.find({
      collection: "articles",
      where,
      select: SUMMARY_FIELDS,
      depth: 0,
      sort: NEWEST,
      limit: PAGE_SIZE,
      page,
      ...asVisitor,
    });

    return {
      articles: await summaries(docs, categories),
      categories: categoryTree(categories),
      pagination: { page, totalPages, total: totalDocs },
    };
  }

  async function newest(where: Where) {
    const { docs } = await payload.find({
      collection: "articles",
      where,
      select: { ...SUMMARY_FIELDS, content: true },
      depth: 0,
      sort: NEWEST,
      limit: 1,
      ...asVisitor,
    });

    return docs[0];
  }

  /** Editors curate the homepage by ordering the Pieces in the latest Worn Now Article. */
  async function coverStory() {
    const categories = await readCategories();
    const edit = categories.find(({ slug }) => slug === "worn-now");

    const featured =
      edit === undefined
        ? undefined
        : await newest({ category: { equals: edit.id } });

    const doc = featured ?? (await newest({}));

    if (doc === undefined) {
      return null;
    }

    const [summary] = await summaries([doc], categories);

    return {
      summary,
      curated: featured !== undefined,
      pieceIds: referencedIds(doc.content).pieces,
    };
  }

  /** Looks up everything the content refers to in one go, as a visitor may see it. */
  async function references(
    content: ArticleContent | null | undefined
  ): Promise<ArticleReferences> {
    const ids = referencedIds(content);

    const [pieceDocs, photos, articles, drops] = await Promise.all([
      ids.pieces.length === 0
        ? []
        : payload
            .find({
              collection: "pieces",
              where: { id: { in: ids.pieces } },
              select: PIECE_FIELDS,
              depth: 0,
              pagination: false,
              ...asVisitor,
            })
            .then(({ docs }) => docs),
      photosById(ids.images),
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
            .then(({ docs }) => docs),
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
            .then(({ docs }) => docs),
    ]);

    const pieces = await pieceViews(payload, pieceDocs, pricing);

    return {
      pieces: Object.fromEntries(pieces.map((piece) => [piece.id, piece])),
      photos: Object.fromEntries(photos),
      links: Object.fromEntries([
        ...linksTo("/pieces/$slug", pieces),
        ...linksTo("/journal/$slug", articles),
        ...linksTo("/drops/$slug", drops),
      ]),
    };
  }

  async function article(
    slug: string,
    { preview = false }: { preview?: boolean } = {}
  ) {
    const [{ docs }, categories] = await Promise.all([
      payload.find({
        collection: "articles",
        where: { slug: { equals: slug } },
        select: {
          ...SUMMARY_FIELDS,
          content: true,
          meta: true,
          updatedAt: true,
        },
        depth: 0,
        limit: 1,
        ...(preview ? { draft: true, overrideAccess: true } : asVisitor),
      }),
      readCategories(),
    ]);

    const [doc] = docs;

    if (doc === undefined) {
      pageNotFound();
    }

    const { docs: others } = await payload.find({
      collection: "articles",
      where: { id: { not_equals: doc.id } },
      select: SUMMARY_FIELDS,
      depth: 0,
      sort: NEWEST,
      limit: MORE_ARTICLES,
      ...asVisitor,
    });

    const [[summary, ...more], found, meta] = await Promise.all([
      summaries([doc, ...others], categories),
      references(doc.content),
      readPageMeta(payload, doc.meta),
    ]);

    return {
      article: summary,
      content: doc.content,
      references: found,
      more,
      meta,
      updatedAt: doc.updatedAt,
    };
  }

  return { browse, article, coverStory };
}
