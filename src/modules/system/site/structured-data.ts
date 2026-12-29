import type {
  Brand,
  BreadcrumbList,
  CollectionPage,
  WithContext,
} from "schema-dts";

import type { SeoSite } from "./seo";

/** The way to a page from the home page, which is added first. The page itself comes last. */
export function breadcrumbs(
  { name, absoluteUrl }: SeoSite,
  steps: readonly { name: string; path: string }[]
): WithContext<BreadcrumbList> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name, path: "/" }, ...steps].map((step, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: step.name,
      item: absoluteUrl(step.path),
    })),
  };
}

interface Listing {
  name: string;
  description?: string;
  path: string;
  /** What the page lists, in order. */
  items: readonly { name: string; path: string }[];
  about?: Brand;
}

/** A page that lists others, such as the catalogue or the Journal. */
export function collectionPage(
  { absoluteUrl }: SeoSite,
  { name, description, path, items, about }: Listing
): WithContext<CollectionPage> {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name,
    description,
    url: absoluteUrl(path),
    about,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: items.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        url: absoluteUrl(item.path),
      })),
    },
  };
}
