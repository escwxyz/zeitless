import type { BlogPosting, Thing, WithContext } from "schema-dts";

import { pagePath } from "@/modules/system/site/page-paths";
import type { SeoSite } from "@/modules/system/site/seo";
import {
  breadcrumbs,
  collectionPage,
} from "@/modules/system/site/structured-data";

import type { ArticleSummary } from "./articles.server";

const JOURNAL = { name: "Journal", path: "/journal" };

/** An Article as search engines read it. The shop is its author. */
export function articleStructuredData(
  { cover, excerpt, publishedAt, slug, title }: ArticleSummary,
  updatedAt: string,
  site: SeoSite
): WithContext<Thing>[] {
  const { name, absoluteUrl } = site;
  const path = pagePath("articles", slug);
  const url = absoluteUrl(path);

  const shop = {
    "@type": "Organization",
    name,
    url: absoluteUrl("/"),
  } as const;

  const posting: WithContext<BlogPosting> = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: title,
    description: excerpt,
    url,
    mainEntityOfPage: url,
    author: shop,
    publisher: shop,
    image: cover === null ? undefined : absoluteUrl(cover.url),
    datePublished: publishedAt ?? undefined,
    dateModified: updatedAt,
  };

  return [posting, breadcrumbs(site, [JOURNAL, { name: title, path }])];
}

/** A page of the Journal. */
export const journalStructuredData = (
  { articles, path }: { articles: readonly ArticleSummary[]; path: string },
  site: SeoSite
): WithContext<Thing>[] => [
  collectionPage(site, {
    name: JOURNAL.name,
    path,
    items: articles.map(({ slug, title }) => ({
      name: title,
      path: pagePath("articles", slug),
    })),
  }),
  breadcrumbs(site, [JOURNAL]),
];
