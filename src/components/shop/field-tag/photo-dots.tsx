import { cn } from "@/lib/utils";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";

/** How many dots fit beside "Expand" on the narrowest phones. */
const MAX_DOTS = 7;

/**
 * One dot per photo, at most seven in view. The row slides to keep the current dot in the middle
 * and fades at an end with more photos beyond it.
 */
export function PhotoDots({
  photos,
  current,
  onSelect,
}: {
  photos: PieceView["photos"];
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
