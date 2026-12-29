import { ArrowDownIcon } from "@phosphor-icons/react";
import {
  createFileRoute,
  getRouteApi,
  useRouter,
} from "@tanstack/react-router";
import { useEffect } from "react";

import { DropCountdown } from "@/components/shop/drop/drop-countdown";
import { DropReminderForm } from "@/components/shop/drop/drop-reminder-form";
import { VeiledPiece } from "@/components/shop/drop/veiled-piece";
import { LocalTime } from "@/components/shop/local-time";
import { OffTheLine } from "@/components/shop/off-the-line";
import { Pagination } from "@/components/shop/pagination";
import { ArchivalCanvas } from "@/components/shop/shaders/archival-canvas";
import { useServerNow } from "@/hooks/use-now";
import {
  dropSearch,
  getDrop,
} from "@/modules/ecommerce/catalogue/catalogue.function";
import { pieceListingStructuredData } from "@/modules/ecommerce/catalogue/listing-structured-data";
import { PieceCard } from "@/modules/ecommerce/catalogue/piece-card.component";
import { listingPath, pageSeo } from "@/modules/system/site/seo";

const route = getRouteApi("/_frontend/drops/$slug");

const RELEASE_POLL_MS = 5000;

function dropStatusLabel(live: boolean, releasing: boolean): string {
  if (live) {
    return "Released";
  }

  return releasing ? "Releasing" : "Releases";
}

function DropPage() {
  const { drop, pieces, pagination, readAt } = route.useLoaderData();
  const router = useRouter();
  const now = useServerNow(readAt);
  const live = drop.released;
  const releasing = !drop.released && now >= Date.parse(drop.releaseAt);
  const firstNumber = (pagination.page - 1) * 24 + 1;

  useEffect(() => {
    const revalidate = () => {
      void router.invalidate({
        filter: (match) => match.routeId === "/_frontend/drops/$slug",
      });
    };

    if (releasing) {
      revalidate();
    }

    const timer = releasing
      ? window.setInterval(revalidate, RELEASE_POLL_MS)
      : null;

    return () => {
      if (timer !== null) {
        window.clearInterval(timer);
      }
    };
  }, [releasing, router]);

  return (
    <main className="flex flex-col" id="main">
      <section className="border-hairline relative isolate flex min-h-[72dvh] flex-col items-center justify-center gap-8 overflow-hidden border-b px-5 py-16 text-center md:px-10 md:py-24">
        <ArchivalCanvas variant="drop" />

        <div className="relative z-10 flex max-w-3xl flex-col items-center gap-6">
          <p className="eyebrow text-ink-secondary flex items-center gap-2.5">
            <span aria-hidden="true" className="status-dot" />
            <span>
              Drop · {dropStatusLabel(live, releasing)}{" "}
              <LocalTime iso={drop.releaseAt} />
            </span>
          </p>

          <h1 className="font-editorial text-display text-ink">{drop.name}</h1>

          {drop.description === null ? null : (
            <p className="text-ink-secondary max-w-[54ch] text-base text-pretty">
              {drop.description}
            </p>
          )}

          <DropCountdown
            live={live}
            now={now}
            releaseAt={drop.releaseAt}
            releasing={releasing}
          />

          <div
            className="flex w-full flex-col items-center gap-4 pt-2"
            id="reminder"
          >
            {drop.dropLimit === null ? null : (
              <p className="eyebrow border-hairline-strong bg-surface-elevated/85 text-ink border px-3.5 py-1.5 backdrop-blur-xs">
                Drop Limit · {drop.dropLimit} per Customer
              </p>
            )}
            {live ? (
              <a className="btn-primary" href="#pieces">
                <span>Browse Drop Pieces</span>
                <ArrowDownIcon aria-hidden="true" className="size-3.5" />
              </a>
            ) : (
              <DropReminderForm dropId={drop.id} />
            )}
          </div>
        </div>
      </section>

      <section
        aria-labelledby="pieces-heading"
        className="mx-auto flex w-full max-w-[1440px] flex-col gap-8 px-5 pt-14 pb-12 md:px-10"
        id="pieces"
      >
        <div className="border-hairline flex flex-wrap items-end justify-between gap-4 border-b pb-5">
          <div className="flex flex-col gap-1">
            <p className="eyebrow text-ink-muted">
              {live ? "Available Now" : "Scheduled Preview"}
            </p>
            <h2
              className="font-editorial text-headline text-ink"
              id="pieces-heading"
            >
              Pieces in this Drop
            </h2>
          </div>
          <span className="meta-mono text-ink-muted">
            {String(pagination.totalPieces).padStart(3, "0")}{" "}
            {pagination.totalPieces === 1 ? "Piece" : "Pieces"}
          </span>
        </div>

        {pieces.length === 0 ? (
          <p className="text-ink-secondary text-sm">
            No Pieces have been assigned to this Drop yet.
          </p>
        ) : (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-7 lg:gap-y-14">
            {pieces.map((piece, index) => (
              <li key={piece.id}>
                {live && piece.state !== "scheduled" ? (
                  <PieceCard number={firstNumber + index} piece={piece} />
                ) : (
                  <VeiledPiece number={firstNumber + index} piece={piece} />
                )}
              </li>
            ))}
          </ul>
        )}

        <Pagination {...pagination} total={pagination.totalPieces} />
      </section>
    </main>
  );
}

export const Route = createFileRoute("/_frontend/drops/$slug")({
  validateSearch: dropSearch,
  loaderDeps: ({ search }) => search,
  loader: async ({ params, deps }) =>
    await getDrop({ data: { slug: params.slug, page: deps.page } }),
  // The countdown and release need fresh data, even just after a preload
  preloadStaleTime: 0,
  component: DropPage,
  // Set here so a missing one keeps the header and footer
  notFoundComponent: OffTheLine,
  head: ({ loaderData, match, matches, params }) => {
    if (loaderData === undefined) {
      return pageSeo(matches, { title: "Drop", noIndex: true });
    }

    const { drop, meta, pieces } = loaderData;
    const description = drop.description ?? undefined;
    const path = listingPath(`/drops/${params.slug}`, match.loaderDeps);

    return pageSeo(matches, {
      meta,
      title: drop.name,
      description,
      path,
      structuredData: (site) =>
        pieceListingStructuredData(
          { name: drop.name, description, path, pieces },
          site
        ),
    });
  },
});
