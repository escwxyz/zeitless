import type { Thing, WithContext } from "schema-dts";
import { z } from "zod";

import { DEFAULT_SITE } from "./site-defaults";

const layoutData = z.object({
  site: z.object({
    name: z.string(),
    tagline: z.string(),
    description: z.string(),
    url: z.string(),
  }),
});

type Matches = readonly { routeId: string; loaderData?: unknown }[];

/** What a page's structured data says about the shop, and its addresses in full. */
export interface SeoSite {
  name: string;
  description: string;
  absoluteUrl: (path: string) => string;
}

interface PageSeo {
  /** The shop's name is added to it. Without one, the page is titled like the shop itself. */
  title?: string;
  /** The shop's own description when missing. */
  description?: string;
  /** The page's one address, for search engines and shared links. */
  path?: string;
  image?: { url: string; alt: string };
  /** When an Article was published. Only an Article has this. */
  article?: { publishedAt: string | null };
  /** Keeps the page out of search engines, and its address out of its tags. */
  noIndex?: boolean;
  structuredData?: (site: SeoSite) => WithContext<Thing>[];
}

interface MetaTag {
  title?: string;
  name?: string;
  property?: string;
  content?: string;
  // The router escapes this one, so text written by Staff can't close the script
  "script:ld+json"?: WithContext<Thing>;
}

const MAX_DESCRIPTION = 160;

/** Text on one line, cut between words to what search engines show of a description. */
export function metaDescription(text: string): string {
  const line = text.replaceAll(/\s+/gu, " ").trim();

  if (line.length <= MAX_DESCRIPTION) {
    return line;
  }

  const cut = line.slice(0, MAX_DESCRIPTION);
  const lastSpace = cut.lastIndexOf(" ");

  return `${cut.slice(0, lastSpace === -1 ? MAX_DESCRIPTION - 1 : lastSpace)}…`;
}

/**
 * The address search engines should list a page of results under. Filters make endless
 * combinations of the same results, so a filtered page counts as the unfiltered one.
 */
export function listingPath(
  path: string,
  {
    page = 1,
    ...filters
  }: { page?: number } & Record<string, string | number | boolean | undefined>
): string {
  const filtered = Object.values(filters).some((value) => value !== undefined);

  return filtered || page === 1 ? path : `${path}?page=${page}`;
}

/** The shop, from what the storefront layout loaded. */
function siteFrom(matches: Matches) {
  const layout = matches.find(({ routeId }) => routeId === "/_frontend");
  const { data } = layoutData.safeParse(layout?.loaderData);

  // The layout's data is missing when it failed to load
  return data?.site ?? { ...DEFAULT_SITE, url: undefined };
}

/** The shop's name in a route's `head`. */
export const siteNameFrom = (matches: Matches) => siteFrom(matches).name;

/** The tags of a storefront page, for its route's `head`. */
export function pageSeo(
  matches: Matches,
  {
    title,
    description,
    path,
    image,
    article,
    noIndex = false,
    structuredData,
  }: PageSeo = {}
) {
  const site = siteFrom(matches);

  const fullTitle =
    title === undefined
      ? `${site.name} · ${site.tagline}`
      : `${title} · ${site.name}`;

  const summary = metaDescription(description ?? site.description);

  const meta: MetaTag[] = [
    { title: fullTitle },
    { name: "description", content: summary },
  ];

  if (noIndex) {
    meta.push({ name: "robots", content: "noindex" });

    return { links: [], meta };
  }

  meta.push(
    { property: "og:site_name", content: site.name },
    {
      property: "og:type",
      content: article === undefined ? "website" : "article",
    },
    { property: "og:title", content: title ?? fullTitle },
    { property: "og:description", content: summary },
    {
      name: "twitter:card",
      content: image === undefined ? "summary" : "summary_large_image",
    }
  );

  if (article !== undefined && article.publishedAt !== null) {
    meta.push({
      property: "article:published_time",
      content: article.publishedAt,
    });
  }

  const { url: siteUrl } = site;

  if (siteUrl === undefined) {
    return { links: [], meta };
  }

  const absoluteUrl = (to: string) => new URL(to, siteUrl).href;

  if (image !== undefined) {
    meta.push(
      { property: "og:image", content: absoluteUrl(image.url) },
      { property: "og:image:alt", content: image.alt }
    );
  }

  for (const data of structuredData?.({
    name: site.name,
    description: site.description,
    absoluteUrl,
  }) ?? []) {
    meta.push({ "script:ld+json": data });
  }

  if (path === undefined) {
    return { links: [], meta };
  }

  const url = absoluteUrl(path);
  meta.push({ property: "og:url", content: url });

  return { links: [{ rel: "canonical", href: url }], meta };
}
