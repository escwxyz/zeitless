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

/** Shown for a shared page without an image of its own. From `public/`, 1200×630. */
export const DEFAULT_OG_IMAGE = "/og.png";

type Matches = readonly { routeId: string; loaderData?: unknown }[];

/** What a page's structured data says about the shop, and its addresses in full. */
export interface SeoSite {
  name: string;
  description: string;
  absoluteUrl: (path: string) => string;
}

/** What Staff wrote for one page in the admin, which wins over what the page says by itself. */
export interface PageMeta {
  /** The whole title: the shop's name isn't added to it. */
  title?: string;
  description?: string;
  image?: { url: string; alt: string };
}

interface PageSeo {
  meta?: PageMeta;
  /** The shop's name is added to it. Without one, the page is titled like the shop itself. */
  title?: string;
  /** The shop's own description when missing. */
  description?: string;
  /** The page's one address, for search engines and shared links. */
  path?: string;
  /** The shop's own image when missing. */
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

// A dash right before a number is a minus sign, as in "-10°C"
const BULLET = /^(?:[*•·]|[-–—](?![\d.,]))\s*/u;
const INLINE_BULLET = /\s+[-–—*•·]\s+/u;
const ENDS_IN_PUNCTUATION = /[.,;:!?]$/u;

/** Text on one line. Lists, as Staff often write them, become "one, two, three". */
export function plainLine(text: string): string {
  let line = "";
  let afterItem = false;

  for (const raw of text.split(/\r?\n/u)) {
    const trimmed = raw.trim();
    const isItem = BULLET.test(trimmed);

    // A list that already lost its line breaks still has its bullets
    const parts = isItem
      ? trimmed.replace(BULLET, "").split(INLINE_BULLET)
      : [trimmed];

    for (const part of parts.filter((item) => item !== "")) {
      const inList = isItem || afterItem;
      const separator = inList && !ENDS_IN_PUNCTUATION.test(line) ? ", " : " ";

      line = line === "" ? part : `${line}${separator}${part}`;
      afterItem = isItem;
    }
  }

  return line.replaceAll(/\s+/gu, " ");
}

/** Text on one line, cut between words to what search engines show of a description. */
export function metaDescription(text: string, max = MAX_DESCRIPTION): string {
  const line = plainLine(text);

  if (line.length <= max) {
    return line;
  }

  const cut = line.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");

  return `${cut.slice(0, lastSpace === -1 ? max - 1 : lastSpace)}…`;
}

type ListingSearch = { page?: number } & Record<
  string,
  string | number | boolean | undefined
>;

/** Whether a page of results shows only some of them, whichever page it is. */
export const isFiltered = ({ page: _page, ...filters }: ListingSearch) =>
  Object.values(filters).some((value) => value !== undefined);

/**
 * The address search engines should list a page of results under. Filters make endless
 * combinations of the same results, so a filtered page counts as the unfiltered one.
 */
export function listingPath(path: string, search: ListingSearch): string {
  const { page = 1 } = search;

  return isFiltered(search) || page === 1 ? path : `${path}?page=${page}`;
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

/** How a page is titled, described and pictured: by Staff, by itself or like the shop, in that order. */
function pageTexts(
  site: { name: string; tagline: string; description: string },
  { meta = {}, title, description, image }: PageSeo
) {
  const ownTitle =
    title === undefined
      ? `${site.name} · ${site.tagline}`
      : `${title} · ${site.name}`;

  return {
    fullTitle: meta.title ?? ownTitle,
    // Shared links name the shop separately
    sharedTitle: meta.title ?? title ?? ownTitle,
    summary: metaDescription(
      meta.description ?? description ?? site.description
    ),
    shared: meta.image ?? image ?? { url: DEFAULT_OG_IMAGE, alt: site.name },
  };
}

/** The tags of a storefront page, for its route's `head`. */
export function pageSeo(matches: Matches, page: PageSeo = {}) {
  const { path, article, noIndex = false, structuredData } = page;
  const site = siteFrom(matches);

  const { fullTitle, sharedTitle, summary, shared } = pageTexts(site, page);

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
    { property: "og:title", content: sharedTitle },
    { property: "og:description", content: summary },
    { name: "twitter:card", content: "summary_large_image" }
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

  meta.push(
    { property: "og:image", content: absoluteUrl(shared.url) },
    { property: "og:image:alt", content: shared.alt }
  );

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
