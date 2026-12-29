import type { BasePayload } from "payload";

import { asVisitor } from "@/lib/visitor.access";

import { pagePath, SEO_COLLECTIONS } from "./page-paths";
import { writtenLegalPages } from "./site.server";

interface SitemapEntry {
  path: string;
  /** When the page last changed. Pages that only list others don't say. */
  updatedAt?: string;
}

const LISTINGS = ["/", "/shop", "/archive", "/brands", "/journal"];

/** Every page search engines should know, as a visitor may see it: no Drafts, no future Articles. */
export async function sitemapEntries(
  payload: BasePayload
): Promise<SitemapEntry[]> {
  const [legalPages, ...documents] = await Promise.all([
    writtenLegalPages(payload),
    ...SEO_COLLECTIONS.map(async (collection) => {
      const { docs } = await payload.find({
        collection,
        select: { slug: true, updatedAt: true },
        depth: 0,
        pagination: false,
        sort: "-updatedAt",
        ...asVisitor,
      });

      return docs.map(({ slug, updatedAt }) => ({
        path: pagePath(collection, slug),
        updatedAt,
      }));
    }),
  ]);

  return [
    ...LISTINGS.map((path) => ({ path })),
    ...documents.flat(),
    ...legalPages.map(({ slug }) => ({ path: `/legal/${slug}` })),
  ];
}

/**
 * The sitemap search engines read. One file may list 50,000 pages, far more than the shop has.
 * Slugs are URL-encoded, so no address needs escaping in XML.
 */
export function sitemapXml(
  entries: readonly SitemapEntry[],
  siteUrl: string
): string {
  const urls = entries.map(({ path, updatedAt }) => {
    const lastmod =
      updatedAt === undefined ? "" : `<lastmod>${updatedAt}</lastmod>`;

    return `  <url><loc>${new URL(path, siteUrl).href}</loc>${lastmod}</url>`;
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    "</urlset>",
    "",
  ].join("\n");
}
