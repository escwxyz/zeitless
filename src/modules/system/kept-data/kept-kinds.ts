import { LEGAL_PAGES } from "@/modules/system/site/legal-pages";

/** The collections whose documents are kept in memory. Each is one kind of data. */
const KEPT_COLLECTIONS = [
  "brands",
  "categories",
  "styles",
  "measurement-names",
  "articles",
  "article-categories",
  "exchange-rates",
  "shipping-zones",
] as const;

/** Everything that is kept until Staff change it. Each kind has its own version. */
export const KEPT_KINDS = [
  ...KEPT_COLLECTIONS,
  "site-settings",
  "chat-settings",
  // All of them together
  "legal-pages",
] as const;

export type KeptKind = (typeof KEPT_KINDS)[number];

/** The column of `data_versions` that holds a kind's version. */
export const versionColumn = (kind: KeptKind) => kind.replaceAll("-", "_");

export const collectionKind = (slug: string): KeptKind | undefined =>
  KEPT_COLLECTIONS.find((kind) => kind === slug);

export function globalKind(slug: string): KeptKind | undefined {
  if (slug === "site-settings" || slug === "chat-settings") {
    return slug;
  }

  return LEGAL_PAGES.some((page) => page.slug === slug)
    ? "legal-pages"
    : undefined;
}
