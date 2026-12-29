import {
  FunnelSimpleIcon,
  GridFourIcon,
  ListBulletsIcon,
} from "@phosphor-icons/react";
import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import { useSetAtom } from "jotai";
import { useState } from "react";
import { z } from "zod";

import { filterOpenAtom } from "@/atoms/ui";
import { ActiveFilters } from "@/components/shop/active-filters";
import { ArchiveLedger } from "@/components/shop/archive/archive-ledger";
import { CountUp } from "@/components/shop/count-up";
import { LogbookPreview } from "@/components/shop/logbook-preview";
import { Pagination } from "@/components/shop/pagination";
import { getCatalogue } from "@/modules/ecommerce/catalogue/catalogue.function";
import { catalogueFilters } from "@/modules/ecommerce/catalogue/catalogue.schema";
import { pieceListingStructuredData } from "@/modules/ecommerce/catalogue/listing-structured-data";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";
import {
  isFiltered,
  listingPath,
  pageSeo,
  siteNameFrom,
} from "@/modules/system/site/seo";

const route = getRouteApi("/_frontend/archive");
const layout = getRouteApi("/_frontend");

const PAGE_SIZE = 24;

const archiveSearch = catalogueFilters.extend({
  view: z.enum(["index", "gallery"]).optional().catch(undefined),
});

function ArchivePage() {
  const { pieces, pagination } = route.useLoaderData();
  const { site } = layout.useLoaderData();
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const openFilter = useSetAtom(filterOpenAtom);
  const [hovered, setHovered] = useState<PieceView | null>(null);
  const first = (pagination.page - 1) * PAGE_SIZE + 1;
  const view = search.view === "gallery" ? "gallery" : "index";

  return (
    <main
      className="mx-auto flex max-w-[1440px] flex-col gap-10 px-5 pt-12 pb-16 md:px-10 md:pt-16"
      id="main"
    >
      <header className="border-hairline flex flex-col gap-6 border-b pb-10 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-3">
          <p className="eyebrow text-ink-muted">Permanent Record</p>
          <h1 className="font-editorial text-display text-ink">
            The <em className="font-normal italic">Archive</em>
          </h1>
          <p className="text-ink-secondary max-w-[54ch] text-base text-pretty">
            Every Sold and Retired Piece that has passed through {site.name}.
            Once a Piece leaves the catalogue, its measurements and photography
            stay here for reference.
          </p>
        </div>

        <div className="flex flex-col items-start gap-4 md:items-end">
          <p className="meta-mono text-ink-muted flex items-baseline gap-2.5">
            <CountUp
              className="font-editorial text-headline text-ink"
              value={pagination.totalPieces}
            />
            <span>
              {pagination.totalPieces === 1
                ? "Piece archived"
                : "Pieces archived"}
            </span>
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              className="eyebrow border-hairline-strong text-ink hover:bg-surface-subtle inline-flex min-h-10 items-center gap-2 border px-3.5 transition-colors"
              onClick={() => {
                openFilter(true);
              }}
              type="button"
            >
              <FunnelSimpleIcon aria-hidden="true" className="size-3.5" />
              Filter
            </button>

            <SegmentedControl
              aria-label="Archive layout"
              onValueChange={(next) => {
                if (next === "index" || next === "gallery") {
                  void navigate({
                    search: (previous) => ({
                      ...previous,
                      view: next === "index" ? undefined : next,
                    }),
                    replace: true,
                  });
                }
              }}
              value={view}
            >
              <SegmentedControlIndicator />
              <SegmentedControlItem value="index">
                <ListBulletsIcon aria-hidden="true" className="size-3.5" />
                <span>Index</span>
              </SegmentedControlItem>
              <SegmentedControlItem value="gallery">
                <GridFourIcon aria-hidden="true" className="size-3.5" />
                <span>Gallery</span>
              </SegmentedControlItem>
            </SegmentedControl>
          </div>
        </div>
      </header>

      <ActiveFilters to="/archive" />

      <ArchiveLedger
        siteName={site.name}
        first={first}
        onHover={setHovered}
        pieces={pieces}
        view={view}
      />

      <Pagination {...pagination} total={pagination.totalPieces} />
      {view === "index" ? <LogbookPreview piece={hovered} /> : null}
    </main>
  );
}

export const Route = createFileRoute("/_frontend/archive")({
  validateSearch: archiveSearch,
  loaderDeps: ({ search: { view: _view, ...filters } }) => filters,
  loader: async ({ deps }) =>
    await getCatalogue({ data: { ...deps, archive: true } }),
  // Sold and Retired Pieces rarely change
  staleTime: 5 * 60_000,
  component: ArchivePage,
  head: ({ loaderData, match, matches }) => {
    const path = listingPath("/archive", match.loaderDeps);

    return pageSeo(matches, {
      title: "Archive",
      description: `Every Sold and Retired Piece in the ${siteNameFrom(matches)} archive, preserved with measurements.`,
      path,
      // A filtered page counts as the unfiltered one, which lists other Pieces
      structuredData:
        loaderData === undefined || isFiltered(match.loaderDeps)
          ? undefined
          : (site) =>
              pieceListingStructuredData(
                { name: "Archive", path, pieces: loaderData.pieces },
                site
              ),
    });
  },
});
