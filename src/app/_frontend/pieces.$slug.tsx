import { ArrowLeftIcon } from "@phosphor-icons/react";
import { createFileRoute, getRouteApi, Link } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

import { CategoryLink } from "@/components/shop/category-list";
import { FollowingAction } from "@/components/shop/field-tag/following-action";
import { PhotoStage } from "@/components/shop/field-tag/photo-stage";
import { PieceSpec } from "@/components/shop/field-tag/piece-spec";
import { RelatedPieces } from "@/components/shop/field-tag/related-pieces";
import { StickyMobileBar } from "@/components/shop/field-tag/sticky-mobile-bar";
import { OffTheLine } from "@/components/shop/off-the-line";
import { getPiece } from "@/modules/ecommerce/catalogue/catalogue.function";
import { categoryPath } from "@/modules/ecommerce/catalogue/category-tree";
import {
  pieceSeoTitle,
  pieceStructuredData,
  pieceSummary,
} from "@/modules/ecommerce/catalogue/piece-structured-data";
import { capture } from "@/modules/system/analytics/analytics";
import { pieceProperties } from "@/modules/system/analytics/analytics-events";
import { pageSeo } from "@/modules/system/site/seo";

const route = getRouteApi("/_frontend/pieces/$slug");
const layout = getRouteApi("/_frontend");

function PieceDetailPage() {
  const { piece, category, currency, currencies, more, shippingRates } =
    route.useLoaderData();

  const { facets } = layout.useLoaderData();
  const categories = categoryPath(facets.categories, category);
  const actionRef = useRef<HTMLDivElement>(null);
  const specRef = useRef<HTMLDivElement>(null);
  const viewedRef = useRef<string>(null);

  // Loading the same Piece again, such as for another currency, isn't another view
  useEffect(() => {
    if (viewedRef.current !== piece.id) {
      viewedRef.current = piece.id;
      capture("catalogue:piece_view", pieceProperties(piece));
    }
  }, [piece]);

  return (
    <main className="flex flex-col gap-16 pb-12 md:gap-20" id="main">
      <div className="mx-auto w-full max-w-[1440px] pt-4 sm:px-5 sm:pt-6 md:px-10 md:pt-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 px-5 sm:mb-6 sm:px-0">
          <Link
            className="eyebrow text-ink-muted hover:text-ink inline-flex min-h-9 items-center gap-2 transition-colors"
            to={piece.price === null ? "/archive" : "/shop"}
          >
            <ArrowLeftIcon aria-hidden="true" className="size-3.5" />
            <span>
              {piece.price === null ? "Back to Archive" : "Back to Catalogue"}
            </span>
          </Link>
          {categories.length === 0 ? null : (
            <nav aria-label="Breadcrumb">
              <ol className="eyebrow text-ink-muted flex flex-wrap items-center gap-x-2">
                {categories.map((node, index) => (
                  <li className="flex items-center gap-2" key={node.value}>
                    {index === 0 ? null : <span aria-hidden="true">/</span>}
                    <CategoryLink
                      category={node}
                      className="hover:text-ink inline-flex min-h-9 items-center transition-colors"
                    />
                  </li>
                ))}
              </ol>
            </nav>
          )}
        </div>

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-7">
            {/* The key starts at the first photo when a related Piece opens on this same page */}
            <PhotoStage key={piece.id} piece={piece} />
          </div>
          <div className="px-5 sm:px-0 lg:col-span-5 lg:flex lg:flex-col lg:self-stretch">
            <div ref={specRef}>
              <PieceSpec
                actionRef={actionRef}
                currencies={currencies}
                currency={currency}
                facets={facets}
                piece={piece}
                shippingRates={shippingRates}
                styleValue={more.style}
              />
            </div>
            <FollowingAction piece={piece} specRef={specRef} />
          </div>
        </div>
      </div>

      <RelatedPieces pieces={more.pieces} styleValue={more.style} />
      {/* The key hides it again when a related Piece opens on this same page */}
      <StickyMobileBar actionRef={actionRef} key={piece.id} piece={piece} />
    </main>
  );
}

export const Route = createFileRoute("/_frontend/pieces/$slug")({
  loader: async ({ params }) => await getPiece({ data: { slug: params.slug } }),
  // Checkout checks every Piece again, so a Piece shown Available a little too long is harmless
  staleTime: 30_000,
  component: PieceDetailPage,
  // Set here so a missing one keeps the header and footer
  notFoundComponent: OffTheLine,
  head: ({ loaderData, matches }) => {
    if (loaderData === undefined) {
      return pageSeo(matches, { title: "Piece", noIndex: true });
    }

    const { category, meta, piece } = loaderData;

    return pageSeo(matches, {
      meta,
      title: pieceSeoTitle(piece.title, piece.brands),
      description: pieceSummary(piece),
      path: `/pieces/${piece.slug}`,
      image: piece.photos[0],
      structuredData: (site) => pieceStructuredData(piece, category, site),
    });
  },
});
