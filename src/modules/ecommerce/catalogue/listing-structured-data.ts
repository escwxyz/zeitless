import type { Thing, WithContext } from "schema-dts";

import { pagePath } from "@/modules/system/site/page-paths";
import type { SeoSite } from "@/modules/system/site/seo";
import {
  breadcrumbs,
  collectionPage,
} from "@/modules/system/site/structured-data";

import type { PieceView } from "./piece-view";

interface PieceListing {
  name: string;
  description?: string;
  path: string;
  pieces: readonly Pick<PieceView, "slug" | "title">[];
}

const pieceItems = (pieces: PieceListing["pieces"]) =>
  pieces.map(({ slug, title }) => ({
    name: title,
    path: pagePath("pieces", slug),
  }));

/** A page of Pieces: the catalogue, the Archive or a Drop. */
export const pieceListingStructuredData = (
  { pieces, ...page }: PieceListing,
  site: SeoSite
): WithContext<Thing>[] => [
  collectionPage(site, { ...page, items: pieceItems(pieces) }),
  breadcrumbs(site, [page]),
];

/** A Brand's page: who the Brand is, and its Pieces. */
export function brandStructuredData(
  {
    name,
    description,
    image,
    path,
    pieces,
    website,
  }: PieceListing & {
    image: { url: string } | null;
    website: string | null;
  },
  site: SeoSite
): WithContext<Thing>[] {
  return [
    collectionPage(site, {
      name,
      description,
      path,
      items: pieceItems(pieces),
      about: {
        "@type": "Brand",
        name,
        description,
        image: image === null ? undefined : site.absoluteUrl(image.url),
        sameAs: website ?? undefined,
      },
    }),
    breadcrumbs(site, [
      { name: "Brands", path: "/brands" },
      { name, path },
    ]),
  ];
}
