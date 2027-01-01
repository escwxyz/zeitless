import { MagnifyingGlassPlusIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";

import { pad2 } from "@/components/shop/countdown";
import { GalleryLightbox } from "@/components/shop/field-tag/gallery-lightbox";
import { PhotoDots } from "@/components/shop/field-tag/photo-dots";
import { ProtectedImage } from "@/components/shop/protected-image";
import { imageSrcSet, imageUrl } from "@/lib/image-url";
import { cn } from "@/lib/utils";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";

/**
 * Browsers fetch the first photo of both galleries, the hidden one too. With the same sizes they
 * pick the same file, so it is fetched once.
 */
const WIDE_SIZES = "(min-width: 1024px) 58vw, 100vw";

/** Whether a photo plate should span both columns in the desktop expanded mosaic. */
function isFullWidthPlate(index: number, total: number) {
  if (index % 3 === 0) {
    return true;
  }

  // Avoid an orphaned half-width plate at the end of the gallery
  return index === total - 1 && index % 3 === 1;
}

/** Which photo of the swipeable strip is in view. */
const stripIndex = ({ scrollLeft, clientWidth }: HTMLElement) =>
  Math.round(scrollLeft / Math.max(1, clientWidth));

/**
 * Adaptive Piece Gallery:
 * - Desktop (`lg+`): Expanded editorial mosaic (1 full plate, 2 side-by-side, repeating)
 * - Mobile & Tablet (`< lg`): Edge-to-edge swipeable horizontal snap gallery with dots
 * Clicking any plate opens the full-screen Lightbox with thumbnail rail.
 */
export function PhotoStage({ piece }: { piece: PieceView }) {
  const mobileStrip = useRef<HTMLUListElement>(null);
  const [mobileIndex, setMobileIndex] = useState(0);
  // The photo a swipe began on. It can only stop there or at a neighbour, as `scroll-snap-stop`
  // alone lets a hard flick skip photos in Chrome.
  const [swipedFrom, setSwipedFrom] = useState<number | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  const { photos } = piece;
  const gone = piece.price === null;

  if (photos.length === 0) {
    return (
      <div className="aspect-piece bg-surface-subtle border-hairline border" />
    );
  }

  const openLightboxAt = (index: number) => {
    setLightboxIndex(index);
    setLightboxOpen(true);
  };

  const scrollMobileTo = (index: number) => {
    const element = mobileStrip.current;
    const next = (index + photos.length) % photos.length;

    // Every photo has to be a place to stop again before scrolling to one further away
    flushSync(() => {
      setSwipedFrom(null);
    });
    element?.scrollTo({ left: next * element.clientWidth, behavior: "smooth" });
  };

  return (
    <>
      {/* Desktop (lg+): Expanded editorial mosaic gallery */}
      <div className="hidden lg:grid lg:grid-cols-2 lg:gap-2.5">
        {photos.map((photo, index) => {
          const wide = isFullWidthPlate(index, photos.length);

          return (
            <button
              aria-label={`Open ${photo.alt} in gallery lightbox`}
              className={cn(
                "group border-hairline/70 bg-surface-subtle relative block w-full cursor-zoom-in overflow-hidden border p-0 text-left",
                wide ? "aspect-piece col-span-2" : "aspect-piece"
              )}
              key={`${photo.url}-${index}`}
              onClick={() => {
                openLightboxAt(index);
              }}
              type="button"
            >
              <ProtectedImage
                alt={photo.alt}
                className={cn(
                  "piece-card-media fine:group-hover:scale-102 size-full object-cover",
                  index === 0 && "vt-piece",
                  gone && "opacity-85 grayscale"
                )}
                fetchPriority={index === 0 ? "high" : undefined}
                loading={index === 0 ? undefined : "lazy"}
                sizes={wide ? WIDE_SIZES : "29vw"}
                src={imageUrl(photo.url, wide ? 1440 : 960)}
                srcSet={imageSrcSet(photo.url)}
                style={
                  index === 0 ? { "--vt": `piece-${piece.id}` } : undefined
                }
              />

              {index === 0 && gone ? (
                <span className="eyebrow border-ink bg-surface-elevated/92 text-ink pointer-events-none absolute top-4 left-4 border px-3 py-1.5 backdrop-blur-xs">
                  {piece.stateLabel}
                </span>
              ) : null}

              <span className="eyebrow border-hairline bg-surface-elevated/90 text-ink fine:group-hover:opacity-100 pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1.5 border px-2.5 py-1.5 opacity-0 backdrop-blur-xs transition-opacity group-focus-visible:opacity-100">
                <MagnifyingGlassPlusIcon
                  aria-hidden="true"
                  className="size-3.5"
                />
                <span>
                  {pad2(index + 1)} / {pad2(photos.length)}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Mobile & Tablet (< lg): Swipeable snap gallery with indicator bar */}
      <div className="flex flex-col gap-3 lg:hidden">
        <div className="border-hairline bg-surface-subtle relative overflow-hidden border-y sm:border">
          <ul
            aria-label="Piece photography"
            className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
            data-photo-strip
            onScroll={(event) => {
              setMobileIndex(stripIndex(event.currentTarget));
            }}
            onTouchStart={(event) => {
              setSwipedFrom(stripIndex(event.currentTarget));
            }}
            ref={mobileStrip}
          >
            {photos.map((photo, index) => (
              <li
                className={cn(
                  "aspect-piece bg-surface-subtle w-full shrink-0 snap-always",
                  (swipedFrom === null || Math.abs(index - swipedFrom) <= 1) &&
                    "snap-center"
                )}
                key={`mobile-${photo.url}-${index}`}
              >
                <button
                  aria-label={`Open ${photo.alt} in full screen`}
                  className="block size-full cursor-zoom-in border-0 bg-transparent p-0"
                  onClick={() => {
                    openLightboxAt(index);
                  }}
                  type="button"
                >
                  <ProtectedImage
                    alt={photo.alt}
                    className={cn(
                      "size-full object-cover",
                      index === 0 && "vt-piece",
                      gone && "opacity-85 grayscale"
                    )}
                    draggable={false}
                    fetchPriority={index === 0 ? "high" : undefined}
                    loading={index === 0 ? undefined : "lazy"}
                    sizes={index === 0 ? WIDE_SIZES : "100vw"}
                    src={imageUrl(photo.url, 960)}
                    srcSet={imageSrcSet(photo.url)}
                    style={
                      index === 0 ? { "--vt": `piece-${piece.id}` } : undefined
                    }
                  />
                </button>
              </li>
            ))}
          </ul>

          {gone ? (
            <span className="eyebrow border-ink bg-surface-elevated/92 text-ink pointer-events-none absolute top-3 left-3 border px-2.5 py-1 backdrop-blur-xs">
              {piece.stateLabel}
            </span>
          ) : null}

          <span
            aria-live="polite"
            className="meta-mono border-hairline bg-surface-elevated/92 text-ink pointer-events-none absolute right-3 bottom-3 border px-2.5 py-1 backdrop-blur-xs"
          >
            {pad2(mobileIndex + 1)} / {pad2(photos.length)}
          </span>
        </div>

        {photos.length > 1 ? (
          <div className="flex items-center justify-between gap-4 px-5 sm:px-0">
            <PhotoDots
              current={mobileIndex}
              onSelect={scrollMobileTo}
              photos={photos}
            />
            <button
              className="eyebrow text-ink-muted hover:text-ink inline-flex min-h-11 shrink-0 items-center gap-1.5 sm:min-h-9"
              onClick={() => {
                openLightboxAt(mobileIndex);
              }}
              type="button"
            >
              <MagnifyingGlassPlusIcon
                aria-hidden="true"
                className="size-3.5"
              />
              Expand
            </button>
          </div>
        ) : null}
      </div>

      <GalleryLightbox
        activeIndex={lightboxIndex}
        gone={gone}
        onOpenChange={setLightboxOpen}
        onSelect={setLightboxIndex}
        open={lightboxOpen}
        photos={photos}
      />
    </>
  );
}
