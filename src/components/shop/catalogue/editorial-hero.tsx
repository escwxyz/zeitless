import { ArrowRightIcon, ArrowUpRightIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import { useSyncExternalStore } from "react";

import { ProtectedImage } from "@/components/shop/protected-image";
import { ArchivalCanvas } from "@/components/shop/shaders/archival-canvas";
import { imageSrcSet, imageUrl } from "@/lib/image-url";
import { PiecePrice } from "@/modules/ecommerce/catalogue/piece-price.component";
import type {
  DropSummary,
  PieceView,
} from "@/modules/ecommerce/catalogue/piece-view";

const ambientMedia =
  "(min-width: 64rem) and (prefers-reduced-motion: no-preference)";

function subscribeToLight(onChange: () => void) {
  const media = window.matchMedia(ambientMedia);
  media.addEventListener("change", onChange);

  return () => {
    media.removeEventListener("change", onChange);
  };
}

function CoverCaption({ piece }: { piece: PieceView }) {
  const [, detail] = piece.photos;

  return (
    <div className="cover-caption">
      {detail === undefined ? null : (
        <ProtectedImage
          alt={detail.alt}
          className="size-full object-cover"
          frameClassName="aspect-square w-20 sm:w-24 lg:mb-4 lg:w-full"
          sizes="(min-width: 1024px) 24vw, (min-width: 640px) 36vw, 80px"
          src={imageUrl(detail.url, 640)}
          srcSet={imageSrcSet(detail.url)}
        />
      )}
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <p className="eyebrow text-ink-secondary">{piece.brands.join(" × ")}</p>
        <div className="flex w-full flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 className="text-base leading-tight font-medium lg:text-xl">
            {piece.title}
          </h2>
          <PiecePrice className="flex-wrap text-sm" piece={piece} />
        </div>
        <p className="text-ink-secondary text-sm">
          {[piece.season ?? piece.era, piece.sizeLabel, piece.condition]
            .filter(Boolean)
            .join("  /  ")}
        </p>
        <span className="edit-link text-sm">
          View piece <ArrowUpRightIcon aria-hidden="true" />
        </span>
      </div>
    </div>
  );
}

function CoverFeature({
  piece,
  nextDrop,
}: {
  piece?: PieceView;
  nextDrop: DropSummary | null;
}) {
  const photo = piece?.photos[0];

  if (!piece || !photo) {
    return (
      <div className="cover-feature">
        <ProtectedImage
          alt="An olive waxed jacket worn over a white T-shirt"
          className="cover-photo"
          frameClassName="w-full"
          fetchPriority="high"
          src="/editorial/field-jacket.webp"
        />
        <div className="cover-caption">
          <ProtectedImage
            alt="Corduroy collar and brass press stud"
            className="size-full object-cover"
            frameClassName="aspect-square w-20 lg:mb-4 lg:w-full"
            src="/editorial/corduroy.webp"
          />
          <div>
            <p className="text-base">No pieces available right now.</p>
            {nextDrop ? (
              <Link
                className="edit-link"
                params={{ slug: nextDrop.slug }}
                to="/drops/$slug"
              >
                Preview the next Drop <ArrowUpRightIcon aria-hidden="true" />
              </Link>
            ) : (
              <a className="edit-link" href="#news-heading">
                Get Drop news <ArrowRightIcon aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <Link
      className="cover-feature"
      params={{ slug: piece.slug }}
      to="/pieces/$slug"
      viewTransition
    >
      <ProtectedImage
        alt={photo.alt}
        className="cover-photo vt-piece"
        frameClassName="w-full"
        fetchPriority="high"
        sizes="(min-width: 1024px) 36vw, (min-width: 640px) 60vw, 92vw"
        src={imageUrl(photo.url, 960)}
        srcSet={imageSrcSet(photo.url)}
        style={{ "--vt": `piece-${piece.id}` }}
      />
      <CoverCaption piece={piece} />
    </Link>
  );
}

export function EditorialHero({
  spotlight,
  nextDrop,
}: {
  spotlight?: PieceView;
  nextDrop: DropSummary | null;
}) {
  const category = spotlight?.category ?? null;

  const ambient = useSyncExternalStore(
    subscribeToLight,
    () => window.matchMedia(ambientMedia).matches,
    () => false
  );

  return (
    <section aria-labelledby="cover-title" className="relative isolate">
      {ambient ? (
        <ArchivalCanvas className="cover-light" variant="hero" />
      ) : null}
      <div className="home-spread cover">
        <div className="cover-copy">
          <p className="eyebrow font-semibold">
            {category === null ? "Curated secondhand" : `The ${category} edit`}
          </p>
          <h1 className="font-editorial" id="cover-title">
            <span>Made then.</span> <em>Worn now.</em>
          </h1>
          <p className="hidden text-base lg:block">
            One of each. Measured flat in centimetres.
          </p>
          <Link className="edit-link" to={spotlight ? "/shop" : "/archive"}>
            {spotlight ? "Shop the catalogue" : "Browse the archive"}{" "}
            <ArrowRightIcon aria-hidden="true" />
          </Link>
        </div>
        <CoverFeature nextDrop={nextDrop} piece={spotlight} />
      </div>
    </section>
  );
}
