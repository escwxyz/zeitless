import {
  ArrowLeftIcon,
  ArrowRightIcon,
  MagnifyingGlassMinusIcon,
  MagnifyingGlassPlusIcon,
  XIcon,
} from "@phosphor-icons/react";
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@ui-sdk/react/dialog";
import { useEffect, useRef, useState } from "react";

import { imageSrcSet, imageUrl } from "@/lib/image-url";
import { cn } from "@/lib/utils";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";

const pad2 = (value: number) => String(value).padStart(2, "0");

interface PhotoItem {
  url: string;
  alt: string;
}

/**
 * Full-screen gallery lightbox inspired by editorial archive retailers (HHV):
 * vertical thumbnail rail on desktop (horizontal on mobile), centered stage with
 * click-to-zoom loupe, keyboard arrow navigation, and circular close control.
 */
function GalleryLightbox({
  photos,
  activeIndex,
  onSelect,
  open,
  onOpenChange,
  gone,
}: {
  photos: readonly PhotoItem[];
  activeIndex: number;
  onSelect: (index: number) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  gone: boolean;
}) {
  const [zoomed, setZoomed] = useState(false);
  const [focus, setFocus] = useState({ x: 50, y: 50 });
  const activePhoto = photos[activeIndex] ?? photos[0];

  useEffect(() => {
    let removeListener: (() => void) | null = null;

    if (open && photos.length > 1) {
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === "ArrowRight" || event.key === "ArrowDown") {
          event.preventDefault();
          setZoomed(false);
          onSelect((activeIndex + 1) % photos.length);
        } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
          event.preventDefault();
          setZoomed(false);
          onSelect((activeIndex - 1 + photos.length) % photos.length);
        }
      };

      addEventListener("keydown", onKeyDown);
      removeListener = () => {
        removeEventListener("keydown", onKeyDown);
      };
    }

    return () => {
      removeListener?.();
    };
  }, [activeIndex, onSelect, open, photos.length]);

  if (activePhoto === undefined) {
    return null;
  }

  const selectIndex = (index: number) => {
    setZoomed(false);
    onSelect(index);
  };

  return (
    <Dialog
      onOpenChange={(next) => {
        if (!next) {
          setZoomed(false);
        }

        onOpenChange(next);
      }}
      open={open}
    >
      <DialogBackdrop />
      <DialogContent className="bg-surface-elevated fixed inset-0 z-50 flex flex-col border-0 md:flex-row">
        <DialogTitle className="sr-only">
          {activePhoto.alt} — photo {activeIndex + 1} of {photos.length}
        </DialogTitle>

        {/* Left vertical thumbnail rail on md+ */}
        <aside
          aria-label="Gallery thumbnails"
          className="no-scrollbar border-hairline hidden w-24 shrink-0 flex-col gap-3 overflow-y-auto border-r p-4 md:flex lg:w-28"
        >
          {photos.map((photo, index) => {
            const active = index === activeIndex;

            return (
              <button
                aria-current={active ? "true" : undefined}
                aria-label={`View photo ${index + 1}: ${photo.alt}`}
                className={cn(
                  "aspect-piece bg-surface-subtle relative block w-full shrink-0 overflow-hidden border-b-2 transition-opacity",
                  active
                    ? "border-ink opacity-100"
                    : "border-transparent opacity-55 hover:opacity-90"
                )}
                key={`${photo.url}-${index}`}
                onClick={() => {
                  selectIndex(index);
                }}
                type="button"
              >
                <img
                  alt=""
                  className={cn(
                    "size-full object-cover",
                    gone && "opacity-85 grayscale"
                  )}
                  src={imageUrl(photo.url, 320)}
                />
              </button>
            );
          })}
        </aside>

        {/* Center stage */}
        <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4 sm:p-8 md:p-12">
          <div className="meta-mono text-ink-muted absolute top-5 left-5 z-10">
            {pad2(activeIndex + 1)} / {pad2(photos.length)}
          </div>

          <DialogClose
            aria-label="Close gallery"
            className="border-hairline-strong bg-surface-elevated text-ink hover:border-ink hover:bg-surface-subtle absolute top-4 right-4 z-20 inline-flex size-11 items-center justify-center rounded-full border transition-colors md:top-6 md:right-6"
          >
            <XIcon aria-hidden="true" className="size-4" />
          </DialogClose>

          {zoomed ? (
            <button
              aria-label="Exit zoom"
              className="loupe-canvas block size-full cursor-zoom-out border-0 bg-transparent p-0"
              onClick={() => {
                setZoomed(false);
              }}
              onPointerMove={(event) => {
                const box = event.currentTarget.getBoundingClientRect();

                setFocus({
                  x: ((event.clientX - box.left) / box.width) * 100,
                  y: ((event.clientY - box.top) / box.height) * 100,
                });
              }}
              style={{
                "--src": `url("${imageUrl(activePhoto.url, 1440)}")`,
                "--zx": `${focus.x}%`,
                "--zy": `${focus.y}%`,
              }}
              type="button"
            />
          ) : (
            <button
              aria-label={`Zoom into ${activePhoto.alt}`}
              className="group relative flex max-h-full max-w-full cursor-zoom-in items-center justify-center border-0 bg-transparent p-0"
              onClick={(event) => {
                const box = event.currentTarget.getBoundingClientRect();

                setFocus({
                  x: ((event.clientX - box.left) / box.width) * 100,
                  y: ((event.clientY - box.top) / box.height) * 100,
                });
                setZoomed(true);
              }}
              type="button"
            >
              <img
                alt={activePhoto.alt}
                className={cn(
                  "max-h-[82dvh] max-w-full object-contain",
                  gone && "opacity-85 grayscale"
                )}
                src={imageUrl(activePhoto.url, 1440)}
              />
            </button>
          )}

          {/* Stage controls (Prev / Zoom / Next) */}
          <div className="border-hairline bg-surface-elevated/92 absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 border p-1 backdrop-blur-xs md:bottom-6">
            {photos.length > 1 ? (
              <button
                aria-label="Previous photo"
                className="text-ink hover:bg-surface-subtle inline-flex size-11 items-center justify-center transition-colors sm:size-9"
                onClick={() => {
                  selectIndex(
                    (activeIndex - 1 + photos.length) % photos.length
                  );
                }}
                type="button"
              >
                <ArrowLeftIcon aria-hidden="true" className="size-4" />
              </button>
            ) : null}
            <button
              aria-label={zoomed ? "Zoom out" : "Zoom in"}
              className="eyebrow text-ink hover:bg-surface-subtle inline-flex min-h-11 items-center gap-1.5 px-3 transition-colors sm:min-h-9"
              onClick={() => {
                setZoomed((current) => !current);
              }}
              type="button"
            >
              {zoomed ? (
                <>
                  <MagnifyingGlassMinusIcon
                    aria-hidden="true"
                    className="size-3.5"
                  />
                  <span>Fit</span>
                </>
              ) : (
                <>
                  <MagnifyingGlassPlusIcon
                    aria-hidden="true"
                    className="size-3.5"
                  />
                  <span>Zoom</span>
                </>
              )}
            </button>
            {photos.length > 1 ? (
              <button
                aria-label="Next photo"
                className="text-ink hover:bg-surface-subtle inline-flex size-11 items-center justify-center transition-colors sm:size-9"
                onClick={() => {
                  selectIndex((activeIndex + 1) % photos.length);
                }}
                type="button"
              >
                <ArrowRightIcon aria-hidden="true" className="size-4" />
              </button>
            ) : null}
          </div>
        </div>

        {/* Bottom horizontal thumbnail rail on mobile (< md) */}
        <aside
          aria-label="Gallery thumbnails"
          className="no-scrollbar safe-pb-3 border-hairline flex gap-2.5 overflow-x-auto border-t px-4 pt-3 md:hidden"
        >
          {photos.map((photo, index) => {
            const active = index === activeIndex;

            return (
              <button
                aria-current={active ? "true" : undefined}
                aria-label={`View photo ${index + 1}: ${photo.alt}`}
                className={cn(
                  "aspect-piece bg-surface-subtle w-14 shrink-0 overflow-hidden border-b-2 transition-opacity",
                  active
                    ? "border-ink opacity-100"
                    : "border-transparent opacity-55"
                )}
                key={`mobile-${photo.url}-${index}`}
                onClick={() => {
                  selectIndex(index);
                }}
                type="button"
              >
                <img
                  alt=""
                  className={cn(
                    "size-full object-cover",
                    gone && "opacity-85 grayscale"
                  )}
                  src={imageUrl(photo.url, 320)}
                />
              </button>
            );
          })}
        </aside>
      </DialogContent>
    </Dialog>
  );
}

/** Whether a photo plate should span both columns in the desktop expanded mosaic. */
function isFullWidthPlate(index: number, total: number) {
  if (index % 3 === 0) {
    return true;
  }

  // Avoid an orphaned half-width plate at the end of the gallery
  return index === total - 1 && index % 3 === 1;
}

/** How many dots fit beside "Expand" on the narrowest phones. */
const MAX_DOTS = 7;

/**
 * One dot per photo, at most seven in view. The row slides to keep the current dot in the middle
 * and fades at an end with more photos beyond it.
 */
function PhotoDots({
  photos,
  current,
  onSelect,
}: {
  photos: readonly PhotoItem[];
  current: number;
  onSelect: (index: number) => void;
}) {
  const lastStart = Math.max(0, photos.length - MAX_DOTS);

  const start = Math.min(
    Math.max(0, current - Math.floor(MAX_DOTS / 2)),
    lastStart
  );

  return (
    <div
      className="photo-dots"
      data-more-after={start < lastStart ? "" : undefined}
      data-more-before={start > 0 ? "" : undefined}
    >
      <div
        className="photo-dots-row flex items-center gap-1"
        style={{ "--start": start }}
      >
        {photos.map((photo, index) => (
          <button
            aria-current={index === current ? "true" : undefined}
            aria-label={`Go to photo ${index + 1}`}
            className="inline-flex min-h-11 shrink-0 items-center justify-center px-1"
            inert={index < start || index >= start + MAX_DOTS}
            key={`dot-${photo.url}-${index}`}
            onClick={() => {
              onSelect(index);
            }}
            type="button"
          >
            <span
              aria-hidden="true"
              className={cn(
                "block h-1.5 transition-all",
                index === current ? "bg-ink w-7" : "bg-hairline-strong w-3"
              )}
            />
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Adaptive Piece Gallery:
 * - Desktop (`lg+`): Expanded editorial mosaic (1 full plate, 2 side-by-side, repeating)
 * - Mobile & Tablet (`< lg`): Edge-to-edge swipeable horizontal snap gallery with dots
 * Clicking any plate opens the full-screen Lightbox with thumbnail rail.
 */
export function PhotoStage({ piece }: { piece: PieceView }) {
  const mobileStrip = useRef<HTMLUListElement>(null);
  const [mobileIndex, setMobileIndex] = useState(0);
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
              <img
                alt={photo.alt}
                className={cn(
                  "piece-card-media fine:group-hover:scale-102 size-full object-cover",
                  index === 0 && "vt-piece",
                  gone && "opacity-85 grayscale"
                )}
                fetchPriority={index === 0 ? "high" : undefined}
                loading={index <= 1 ? undefined : "lazy"}
                sizes={wide ? "58vw" : "29vw"}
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
            onScroll={(event) => {
              const { scrollLeft, clientWidth } = event.currentTarget;

              setMobileIndex(Math.round(scrollLeft / Math.max(1, clientWidth)));
            }}
            ref={mobileStrip}
          >
            {photos.map((photo, index) => (
              <li
                className="aspect-piece bg-surface-subtle w-full shrink-0 snap-center"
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
                  <img
                    alt={photo.alt}
                    className={cn(
                      "size-full object-cover",
                      index === 0 && "vt-piece",
                      gone && "opacity-85 grayscale"
                    )}
                    draggable={false}
                    fetchPriority={index === 0 ? "high" : undefined}
                    loading={index === 0 ? undefined : "lazy"}
                    sizes="100vw"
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
