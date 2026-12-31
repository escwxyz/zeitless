import type { ItemAvailability, Product, Thing, WithContext } from "schema-dts";

import { pagePath } from "@/modules/system/site/page-paths";
import { plainLine } from "@/modules/system/site/seo";
import type { SeoSite } from "@/modules/system/site/seo";
import { breadcrumbs } from "@/modules/system/site/structured-data";

import type { PieceView } from "./piece-view";

/** Only an Available Piece can be bought: a Scheduled one can't be ordered ahead of its Drop. */
const availability = ({ buyable }: PieceView): ItemAvailability =>
  buyable ? "https://schema.org/InStock" : "https://schema.org/OutOfStock";

/** The words of a name, spaced so that one name is only found in another as whole words. */
const spacedWords = (text: string): string =>
  ` ${text
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter((word) => word !== "")
    .join(" ")} `;

/** A Piece's title after its Brands, leaving out a Brand the title already names. */
export function pieceSeoTitle(
  title: string,
  brands: readonly string[]
): string {
  const titleWords = spacedWords(title);

  const missing = brands.filter(
    (brand) => !titleWords.includes(spacedWords(brand))
  );

  return [missing.join(" × "), title].filter((part) => part !== "").join(" ");
}

/** What a Piece is, for search results and link previews, when Staff wrote no description. */
export const pieceSummary = ({
  brands,
  category,
  condition,
  description,
  sizeLabel,
  title,
}: PieceView): string =>
  description === null
    ? [title, ...brands, category, `Size ${sizeLabel}`, condition]
        .filter((part) => part !== null)
        .join(" · ")
    : plainLine(description);

/** A Piece as search engines read it. Without a Price, it is shown without an offer. */
export function pieceStructuredData(
  piece: PieceView,
  categorySlug: string | undefined,
  site: SeoSite
): WithContext<Thing>[] {
  const { absoluteUrl } = site;
  const path = pagePath("pieces", piece.slug);
  const url = absoluteUrl(path);

  const product: WithContext<Product> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: piece.title,
    description: pieceSummary(piece),
    url,
    image: piece.photos.map((photo) => absoluteUrl(photo.url)),
    brand: piece.brands.map((brand) => ({ "@type": "Brand", name: brand })),
    size: piece.sizeLabel,
    itemCondition: "https://schema.org/UsedCondition",
    category: piece.category ?? undefined,
    offers:
      piece.price === null
        ? undefined
        : {
            "@type": "Offer",
            url,
            price: piece.price.amount / 100,
            priceCurrency: piece.price.currency,
            availability: availability(piece),
          },
  };

  return [
    product,
    breadcrumbs(site, [
      ...(piece.category === null || categorySlug === undefined
        ? []
        : [
            {
              name: piece.category,
              path: `/shop?category=${encodeURIComponent(categorySlug)}`,
            },
          ]),
      { name: piece.title, path },
    ]),
  ];
}
