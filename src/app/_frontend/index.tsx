import { createFileRoute, getRouteApi, redirect } from "@tanstack/react-router";
import { z } from "zod";

import { CatalogueResults } from "@/components/shop/catalogue/catalogue-results";
import { CatalogueToolbar } from "@/components/shop/catalogue/catalogue-toolbar";
import type { CatalogueView } from "@/components/shop/catalogue/catalogue-toolbar";
import {
  EditorialHero,
  ManifestoBand,
} from "@/components/shop/catalogue/editorial-hero";
import { FILTER_NAMES } from "@/components/shop/filter-palette";
import { Pagination } from "@/components/shop/pagination";
import { getCatalogue } from "@/modules/ecommerce/catalogue/catalogue.function";
import { catalogueFilters } from "@/modules/ecommerce/catalogue/catalogue.schema";
import { categoryPath } from "@/modules/ecommerce/catalogue/category-tree";
import { listingPath, pageSeo } from "@/modules/system/site/seo";
import { siteStructuredData } from "@/modules/system/site/site-structured-data";

const route = getRouteApi("/_frontend/");
const layout = getRouteApi("/_frontend");

const homeSearch = catalogueFilters.extend({
  view: z
    .enum(["gallery", "editorial", "index", "sheet", "line"])
    .optional()
    .catch(undefined),
  at: z.string().optional().catch(undefined),
});

function normalizeView(
  view: "gallery" | "editorial" | "index" | "sheet" | "line" | undefined
): CatalogueView {
  if (view === "editorial" || view === "index") {
    return view;
  }

  return "gallery";
}

function CataloguePage() {
  const { pieces, pagination, facets } = route.useLoaderData();
  const { piecesOnLine, nextDrop, readAt, site } = layout.useLoaderData();
  const search = route.useSearch();
  const navigate = route.useNavigate();

  const view = normalizeView(search.view);
  const offset = (pagination.page - 1) * 24;

  const activeFilterCount = FILTER_NAMES.filter(
    (name) => search[name] !== undefined
  ).length;

  const category = categoryPath(facets.categories, search.category).at(-1);

  const showHero = activeFilterCount === 0 && pagination.page === 1;

  const spotlight = pieces.find((piece) => piece.buyable) ?? pieces[0];

  const handleViewChange = (next: string | null) => {
    if (next === "gallery" || next === "editorial" || next === "index") {
      void navigate({
        search: (previous) => ({
          ...previous,
          view: next === "gallery" ? undefined : next,
        }),
        replace: true,
        resetScroll: false,
      });
    }
  };

  return (
    <main id="main">
      {showHero ? (
        <>
          <EditorialHero
            siteName={site.name}
            nextDrop={nextDrop}
            piecesOnLine={piecesOnLine}
            readAt={readAt}
            spotlight={spotlight}
          />
          <ManifestoBand />
        </>
      ) : null}

      <section
        aria-labelledby="catalogue-heading"
        className="mx-auto max-w-[1440px] px-4 pt-10 sm:px-5 sm:pt-12 md:px-10 md:pt-16"
        id="catalogue"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
          <div className="flex flex-col gap-1.5">
            <p className="eyebrow text-ink-muted">Current Catalogue</p>
            <h2
              className="font-editorial text-headline text-ink"
              id="catalogue-heading"
            >
              {category?.label ??
                (activeFilterCount > 0
                  ? "Filtered Archive"
                  : "Available Pieces")}
            </h2>
          </div>
          <p className="meta-mono text-ink-muted">
            {String(pagination.totalPieces).padStart(3, "0")}{" "}
            {pagination.totalPieces === 1 ? "Piece" : "Pieces"}
          </p>
        </div>

        <CatalogueToolbar
          activeCategory={search.category}
          activeFilterCount={activeFilterCount}
          categories={facets.categories}
          onViewChange={handleViewChange}
          view={view}
        />

        <div className="pt-8 md:pt-10">
          <CatalogueResults
            offset={offset}
            pieces={pieces}
            showHero={showHero}
            view={view}
          />
        </div>

        <div className="mt-14">
          <Pagination {...pagination} total={pagination.totalPieces} />
        </div>
      </section>
    </main>
  );
}

export const Route = createFileRoute("/_frontend/")({
  validateSearch: homeSearch,
  beforeLoad: ({ search }) => {
    if (search.archive === true) {
      const { archive: _archive, view: _view, at: _at, ...filters } = search;

      throw redirect({ to: "/archive", search: filters });
    }
  },
  loaderDeps: ({ search: { view: _view, at: _at, ...filters } }) => filters,
  loader: async ({ deps }) => await getCatalogue({ data: deps }),
  // Checkout checks every Piece again, so a Piece shown Available a little too long is harmless
  staleTime: 30_000,
  component: CataloguePage,
  head: ({ match, matches }) =>
    pageSeo(matches, {
      path: listingPath("/", match.loaderDeps),
      structuredData: siteStructuredData,
    }),
});
