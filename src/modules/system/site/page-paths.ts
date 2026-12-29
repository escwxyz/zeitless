/** Where each document with a page of its own is found on the storefront. */
const PAGE_PATHS = {
  pieces: "/pieces",
  brands: "/brands",
  drops: "/drops",
  articles: "/journal",
} as const;

export type SeoCollection = keyof typeof PAGE_PATHS;

export const SEO_COLLECTIONS = [
  "pieces",
  "brands",
  "drops",
  "articles",
] as const satisfies readonly SeoCollection[];

export const isSeoCollection = (
  slug: string | undefined
): slug is SeoCollection => SEO_COLLECTIONS.some((known) => known === slug);

export const pagePath = (collection: SeoCollection, slug: string): string =>
  `${PAGE_PATHS[collection]}/${encodeURIComponent(slug)}`;
