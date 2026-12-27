import { ArrowLeftIcon } from "@phosphor-icons/react";
import { createFileRoute, getRouteApi, Link } from "@tanstack/react-router";
import { useRef } from "react";

import { PhotoStage } from "@/components/shop/field-tag/photo-stage";
import {
  PieceSpec,
  StickyMobileBar,
} from "@/components/shop/field-tag/piece-spec";
import { RelatedPieces } from "@/components/shop/field-tag/related-pieces";
import { OffTheLine } from "@/components/shop/off-the-line";
import { getPiece } from "@/modules/ecommerce/catalogue/catalogue.function";
import { pageTitle } from "@/modules/system/site/page-title";

const route = getRouteApi("/_frontend/pieces/$slug");
const layout = getRouteApi("/_frontend");

function PieceDetailPage() {
  const { piece, currency, currencies, more } = route.useLoaderData();
  const { facets } = layout.useLoaderData();
  const actionRef = useRef<HTMLDivElement>(null);

  return (
    <main className="flex flex-col gap-16 pb-12 md:gap-20" id="main">
      <div className="mx-auto w-full max-w-[1440px] pt-4 sm:px-5 sm:pt-6 md:px-10 md:pt-8">
        <nav aria-label="Breadcrumb" className="mb-4 px-5 sm:mb-6 sm:px-0">
          <Link
            className="eyebrow text-ink-muted hover:text-ink inline-flex min-h-9 items-center gap-2 transition-colors"
            to={piece.price === null ? "/archive" : "/"}
          >
            <ArrowLeftIcon aria-hidden="true" className="size-3.5" />
            <span>
              {piece.price === null ? "Back to Archive" : "Back to Catalogue"}
            </span>
          </Link>
        </nav>

        <div className="grid items-start gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-7">
            <PhotoStage piece={piece} />
          </div>
          <div className="pdp-sticky-panel px-5 sm:px-0 lg:col-span-5">
            <PieceSpec
              actionRef={actionRef}
              currencies={currencies}
              currency={currency}
              facets={facets}
              piece={piece}
              styleValue={more.style}
            />
          </div>
        </div>
      </div>

      <RelatedPieces pieces={more.pieces} styleValue={more.style} />
      <StickyMobileBar actionRef={actionRef} piece={piece} />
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
  head: ({ loaderData, matches }) => ({
    meta: [{ title: pageTitle(matches, loaderData?.piece.title ?? "Piece") }],
  }),
});
