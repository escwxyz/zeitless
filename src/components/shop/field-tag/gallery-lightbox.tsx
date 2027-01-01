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
import { useEffect, useState } from "react";

import { pad2 } from "@/components/shop/countdown";
import { ProtectedImage } from "@/components/shop/protected-image";
import { imageUrl } from "@/lib/image-url";
import { cn } from "@/lib/utils";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";

/**
 * Full-screen gallery lightbox inspired by editorial archive retailers (HHV):
 * vertical thumbnail rail on desktop (horizontal on mobile), centered stage with
 * click-to-zoom loupe, keyboard arrow navigation, and circular close control.
 */
export function GalleryLightbox({
  photos,
  activeIndex,
  onSelect,
  open,
  onOpenChange,
  gone,
}: {
  photos: PieceView["photos"];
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
                <ProtectedImage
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
              <ProtectedImage
                alt={activePhoto.alt}
                className={cn(
                  "max-h-[82dvh] max-w-full object-contain",
                  gone && "opacity-85 grayscale"
                )}
                frameClassName="max-w-full"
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
                <ProtectedImage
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
