import type { BlogPosting, Thing, WithContext } from "schema-dts";

import type { SeoSite } from "@/modules/system/site/seo";

import type { ArticleSummary } from "./articles.server";

/** An Article as search engines read it. The shop is its author. */
export function articleStructuredData(
  { cover, excerpt, publishedAt, slug, title }: ArticleSummary,
  { name, absoluteUrl }: SeoSite
): WithContext<Thing>[] {
  const url = absoluteUrl(`/journal/${slug}`);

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
  };

  return [posting];
}
