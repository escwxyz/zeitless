import { useEffect, useRef } from "react";

import { imageUrl } from "@/lib/image-url";
import { cn } from "@/lib/utils";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";

export function LogbookPreview({ piece }: { piece: PieceView | null }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    let frame = 0;
    let removeListener: (() => void) | null = null;

    if (
      node !== null &&
      typeof window !== "undefined" &&
      matchMedia("(hover: hover) and (pointer: fine)").matches &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const pos = { x: 0, y: 0 };
      const target = { x: 0, y: 0 };

      const tick = () => {
        pos.x += (target.x - pos.x) * 0.2;
        pos.y += (target.y - pos.y) * 0.2;

        const x = Math.min(window.innerWidth - 260, pos.x + 28);
        const y = Math.min(window.innerHeight - 320, Math.max(80, pos.y - 140));

        node.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;

        frame =
          Math.hypot(target.x - pos.x, target.y - pos.y) > 0.5
            ? requestAnimationFrame(tick)
            : 0;
      };

      const onMove = (event: PointerEvent) => {
        target.x = event.clientX;
        target.y = event.clientY;

        if (pos.x === 0 && pos.y === 0) {
          pos.x = target.x;
          pos.y = target.y;
        }

        if (frame === 0) {
          frame = requestAnimationFrame(tick);
        }
      };

      addEventListener("pointermove", onMove, { passive: true });
      removeListener = () => {
        removeEventListener("pointermove", onMove);
      };
    }

    return () => {
      removeListener?.();
      cancelAnimationFrame(frame);
    };
  }, []);

  const photo = piece?.photos[0];

  return (
    <div
      aria-hidden="true"
      className={cn(
        "border-hairline bg-surface-elevated fine:block pointer-events-none fixed top-0 left-0 z-30 hidden w-56 border p-2 shadow-xl transition-opacity duration-200",
        photo === undefined ? "opacity-0" : "opacity-100"
      )}
      ref={ref}
    >
      <div className="aspect-piece bg-surface-subtle overflow-hidden">
        {photo === undefined ? null : (
          <img
            alt=""
            className="size-full object-cover opacity-90 grayscale"
            src={imageUrl(photo.url, 400)}
          />
        )}
      </div>
      {piece === null ? null : (
        <p className="meta-mono text-ink-muted truncate pt-2 text-xs">
          {piece.brands.join(" × ")} · {piece.sizeLabel}
        </p>
      )}
    </div>
  );
}
