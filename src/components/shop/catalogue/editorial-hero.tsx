import { ArrowDownIcon, ArrowRightIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";

import { shortCountdown, timeLeft } from "@/components/shop/countdown";
import { ArchivalCanvas } from "@/components/shop/shaders/archival-canvas";
import { useServerNow } from "@/hooks/use-now";
import { imageSrcSet, imageUrl } from "@/lib/image-url";
import { PiecePrice } from "@/modules/ecommerce/catalogue/piece-price.component";
import type {
  DropSummary,
  PieceView,
} from "@/modules/ecommerce/catalogue/piece-view";

const PILLARS = [
  {
    index: "01",
    title: "Single-Unit Scarcity",
    body: "No variants, no restocks. Adding a Piece to Cart holds nothing — whoever checks out first claims it.",
  },
  {
    index: "02",
    title: "Measurements Over Tags",
    body: "Tag sizes drift across eras and makers. Every garment is laid flat and documented in centimetres.",
  },
  {
    index: "03",
    title: "Honest Archive Pricing",
    body: "Sold under the German Margin Scheme. No discount codes; any Price Reduction shows its 30-day Previous Price.",
  },
] as const;

export function EditorialHero({
  siteName,
  spotlight,
  piecesOnLine,
  nextDrop,
  readAt,
}: {
  siteName: string;
  spotlight: PieceView | undefined;
  piecesOnLine: number;
  nextDrop: DropSummary | null;
  readAt: string;
}) {
  const now = useServerNow(readAt, 60_000);
  const releaseAtMs = nextDrop === null ? null : Date.parse(nextDrop.releaseAt);
  const left = releaseAtMs === null ? null : timeLeft(releaseAtMs, now);
  const spotlightPhoto = spotlight?.photos[0];
  const headlineMeasurement = spotlight?.measurements[0];

  return (
    <section className="border-hairline relative overflow-hidden border-b">
      <ArchivalCanvas variant="hero" />

      <div className="relative z-10 mx-auto grid max-w-[1440px] gap-8 px-4 pt-8 pb-16 sm:gap-10 sm:px-5 sm:pb-14 md:px-10 md:pt-18 md:pb-22 lg:grid-cols-12 lg:items-end lg:gap-10">
        <div className="flex min-w-0 flex-col items-start gap-5 sm:gap-7 lg:col-span-7">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:gap-x-4 sm:gap-y-2">
            <span className="eyebrow text-ink-muted">
              {siteName} Archive · Issue 01
            </span>
            <span
              aria-hidden="true"
              className="text-hairline-strong hidden sm:inline"
            >
              /
            </span>
            <span className="meta-mono text-ink-secondary">
              {String(piecesOnLine).padStart(3, "0")} One-of-One Pieces
              Available
            </span>
          </div>

          <h1 className="font-editorial text-display text-ink max-w-[14ch] tracking-tight">
            One of one, <em className="font-normal italic">documented</em> to
            keep.
          </h1>

          <p className="text-ink-secondary max-w-[54ch] text-base leading-relaxed text-pretty md:text-lg">
            Curated secondhand archive pieces — technical outerwear, Japanese
            workwear, and collectible silhouettes. Every Piece is photographed
            individually, measured flat in centimetres, and sold once.
          </p>

          <div className="grid w-full grid-cols-1 gap-2.5 pt-1 min-[360px]:grid-cols-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-3">
            <a
              className="btn-primary px-4 whitespace-nowrap sm:px-6"
              href="#catalogue"
            >
              <span>Catalogue</span>
              <ArrowDownIcon aria-hidden="true" className="size-3.5" />
            </a>
            <Link
              className="btn-secondary px-4 whitespace-nowrap sm:px-6"
              to="/archive"
            >
              Sold Archive
            </Link>
          </div>

          {nextDrop === null ? null : (
            <Link
              className="border-hairline bg-surface-elevated/85 hover:border-hairline-strong group mt-1 flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 border px-4 py-3 backdrop-blur-xs transition-colors sm:mt-2 sm:inline-flex sm:w-auto"
              params={{ slug: nextDrop.slug }}
              to="/drops/$slug"
            >
              <span className="eyebrow text-ink flex items-center gap-2">
                <span aria-hidden="true" className="status-dot" />
                {left !== null && left.total > 0
                  ? "Upcoming Drop"
                  : "Live Drop"}
              </span>
              <span className="text-ink text-sm font-medium">
                {nextDrop.name}
              </span>
              {releaseAtMs !== null && left !== null && left.total > 0 ? (
                <span className="meta-mono text-ink-muted">
                  {shortCountdown(releaseAtMs, now)}
                </span>
              ) : null}
              <ArrowRightIcon
                aria-hidden="true"
                className="text-ink-muted group-hover:text-ink size-3.5 transition-transform group-hover:translate-x-0.5"
              />
            </Link>
          )}
        </div>

        {spotlight === undefined || spotlightPhoto === undefined ? null : (
          <div className="lg:col-span-5">
            <Link
              className="border-hairline bg-surface-elevated/92 hover:border-hairline-strong group block border p-3.5 backdrop-blur-xs transition-colors sm:p-4"
              params={{ slug: spotlight.slug }}
              to="/pieces/$slug"
              viewTransition
            >
              <div className="aspect-piece bg-surface-subtle relative overflow-hidden">
                <img
                  alt={spotlightPhoto.alt}
                  className="vt-piece fine:group-hover:scale-[1.02] size-full object-cover transition-transform duration-500 ease-out"
                  fetchPriority="high"
                  sizes="(max-width: 1023px) 92vw, 40vw"
                  src={imageUrl(spotlightPhoto.url, 960)}
                  srcSet={imageSrcSet(spotlightPhoto.url)}
                  style={{ "--vt": `piece-${spotlight.id}` }}
                />
                <span className="eyebrow border-hairline bg-surface-elevated/92 text-ink absolute top-3 left-3 border px-2.5 py-1 backdrop-blur-xs">
                  Featured Specimen
                </span>
              </div>
              <div className="flex flex-col gap-1.5 pt-4">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="eyebrow text-ink-muted truncate">
                    {spotlight.brands.join(" × ")}
                  </span>
                  <PiecePrice className="text-sm" piece={spotlight} />
                </div>
                <p className="font-editorial text-title text-ink leading-tight">
                  {spotlight.title}
                </p>
                <p className="meta-mono text-ink-muted flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span>
                    Size {spotlight.sizeLabel} · {spotlight.condition}
                    {headlineMeasurement === undefined
                      ? ""
                      : ` · ${headlineMeasurement.name} ${headlineMeasurement.cm} cm`}
                  </span>
                  <span className="eyebrow text-ink inline-flex items-center gap-1">
                    Inspect
                    <ArrowRightIcon
                      aria-hidden="true"
                      className="size-3 transition-transform group-hover:translate-x-0.5"
                    />
                  </span>
                </p>
              </div>
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}

export function ManifestoBand() {
  return (
    <section
      aria-label="Archive principles"
      className="border-hairline bg-surface border-b"
    >
      <div className="border-hairline divide-hairline mx-auto grid max-w-[1440px] divide-y md:grid-cols-3 md:divide-x md:divide-y-0">
        {PILLARS.map((pillar) => (
          <div
            className="scroll-reveal flex flex-col gap-2 px-4 py-7 sm:px-5 sm:py-8 md:px-10 md:py-10"
            key={pillar.index}
          >
            <span className="meta-mono text-accent">{pillar.index}</span>
            <h2 className="font-editorial text-ink text-xl">{pillar.title}</h2>
            <p className="text-ink-secondary max-w-[40ch] text-sm text-pretty">
              {pillar.body}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
