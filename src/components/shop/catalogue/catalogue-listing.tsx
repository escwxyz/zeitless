import { Link, useNavigate } from "@tanstack/react-router";
import type { z } from "zod";

import { CatalogueResults } from "@/components/shop/catalogue/catalogue-results";
import { CatalogueToolbar } from "@/components/shop/catalogue/catalogue-toolbar";
import type { CatalogueView } from "@/components/shop/catalogue/catalogue-toolbar";
import { FILTER_NAMES } from "@/components/shop/filter-palette";
import { Pagination } from "@/components/shop/pagination";
import type {
  getBrand,
  getCatalogue,
} from "@/modules/ecommerce/catalogue/catalogue.function";
import { brandSlugs } from "@/modules/ecommerce/catalogue/catalogue.schema";
import { categoryPath } from "@/modules/ecommerce/catalogue/category-tree";
import type { shopSearch } from "@/modules/ecommerce/catalogue/shop.schema";

import { BrandIntro } from "./brand-intro";

function normalizeView(
  view: "gallery" | "editorial" | "index" | "sheet" | "line" | undefined
): CatalogueView {
  if (view === "editorial" || view === "index") {
    return view;
  }

  return "gallery";
}

export function CatalogueListing({
  data,
  search,
  brand,
}: {
  data: Awaited<ReturnType<typeof getCatalogue>>;
  search: z.infer<typeof shopSearch>;
  brand?: Awaited<ReturnType<typeof getBrand>>;
}) {
  const { pieces, pagination, facets } = data;
  const navigate = useNavigate();
  const view = normalizeView(search.view);
  const offset = (pagination.page - 1) * 24;

  const refinements = FILTER_NAMES.filter(
    (name) => name !== "brand" && search[name] !== undefined
  ).length;

  const activeFilterCount =
    refinements + (brand ? 1 : brandSlugs(search.brand).length);

  const category = categoryPath(facets.categories, search.category).at(-1);

  const handleViewChange = (next: string | null) => {
    if (next === "gallery" || next === "editorial" || next === "index") {
      void navigate({
        to: ".",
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
      <section
        aria-labelledby="catalogue-heading"
        className="mx-auto max-w-[1440px] px-4 pt-10 sm:px-5 sm:pt-12 md:px-10 md:pt-16"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
          {brand ? (
            <BrandIntro brand={brand} key={brand.slug} />
          ) : (
            <div className="flex flex-col gap-1.5">
              <p className="eyebrow text-ink-muted">Current Catalogue</p>
              <h1
                className="font-editorial text-headline text-ink"
                id="catalogue-heading"
              >
                {category?.label ??
                  (activeFilterCount > 0
                    ? "Filtered Pieces"
                    : "Available Pieces")}
              </h1>
            </div>
          )}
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
          {brand && !pieces.length ? (
            <div className="flex flex-col items-start gap-4 py-8">
              <h2 className="font-editorial text-title">
                {refinements
                  ? "No Pieces match these filters."
                  : "No Pieces currently listed."}
              </h2>
              {refinements || pagination.page > 1 ? (
                <Link className="btn-secondary btn-sm" search={{}} to=".">
                  Show all {brand.name} Pieces
                </Link>
              ) : (
                <Link className="btn-secondary btn-sm" to="/brands">
                  Browse all Brands
                </Link>
              )}
            </div>
          ) : (
            <CatalogueResults offset={offset} pieces={pieces} view={view} />
          )}
        </div>

        <div className="mt-14">
          <Pagination {...pagination} total={pagination.totalPieces} />
        </div>
      </section>
    </main>
  );
}
