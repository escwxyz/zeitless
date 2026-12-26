import { PauseIcon, PlayIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { clock, effect, frameLoop, init, surface } from "vgpu";
import type { FrameLoopHandle, Gpu } from "vgpu";

import { cn } from "@/lib/utils";

import archivalSilkShader from "./archival-silk.wgsl";

interface ArchivalCanvasProps {
  variant?: "hero" | "drop";
  className?: string;
}

function subscribeReducedMotion(onChange: () => void) {
  const media =
    typeof window === "undefined"
      ? null
      : window.matchMedia("(prefers-reduced-motion: reduce)");

  media?.addEventListener("change", onChange);

  return () => {
    media?.removeEventListener("change", onChange);
  };
}

function readReducedMotion() {
  if (typeof window === "undefined") {
    return false;
  }

  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function ArchivalCanvas({
  variant = "hero",
  className,
}: ArchivalCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [webgpuActive, setWebgpuActive] = useState(false);
  const [paused, setPaused] = useState(false);

  const prefersReduced = useSyncExternalStore(
    subscribeReducedMotion,
    readReducedMotion,
    () => false
  );

  const pausedRef = useRef(false);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;

    let cancelled = false;
    let gpu: Gpu | null = null;
    let loop: FrameLoopHandle | null = null;
    let stopResize: (() => void) | null = null;
    let disposeEffect: (() => void) | null = null;
    let observer: IntersectionObserver | null = null;
    let removePointer: (() => void) | null = null;

    if (
      canvas !== null &&
      container !== null &&
      typeof navigator !== "undefined" &&
      "gpu" in navigator
    ) {
      let inView = true;

      const pointer = { x: 0.62, y: 0.42, targetX: 0.62, targetY: 0.42 };

      const onPointerMove = (event: PointerEvent) => {
        const rect = container.getBoundingClientRect();

        if (rect.width <= 0 || rect.height <= 0) {
          return;
        }

        pointer.targetX = Math.min(
          1,
          Math.max(0, (event.clientX - rect.left) / rect.width)
        );
        pointer.targetY = Math.min(
          1,
          Math.max(0, (event.clientY - rect.top) / rect.height)
        );
      };

      observer = new IntersectionObserver(
        ([entry]) => {
          inView = entry?.isIntersecting ?? true;
        },
        { threshold: 0.01 }
      );

      observer.observe(container);
      container.addEventListener("pointermove", onPointerMove, {
        passive: true,
      });
      removePointer = () => {
        container.removeEventListener("pointermove", onPointerMove);
      };

      const mount = async () => {
        if (canvas === null) {
          return;
        }

        try {
          gpu = await init();
        } catch {
          return;
        }

        if (cancelled) {
          gpu.dispose();
          gpu = null;

          return;
        }

        const canvasSurface = surface(gpu, canvas, { dpr: [1, 1.75] });
        const variantCode = variant === "drop" ? 1 : 0;

        const silk = effect(gpu, archivalSilkShader, {
          label: `archival-silk-${variant}`,
          set: {
            params: {
              time: 0,
              aspect:
                canvasSurface.size[1] > 0
                  ? canvasSurface.size[0] / canvasSurface.size[1]
                  : 1.5,
              pointerX: pointer.x,
              pointerY: pointer.y,
              scroll: 0,
              variant: variantCode,
            },
          },
        });

        disposeEffect = () => {
          silk.dispose();
        };

        stopResize = canvasSurface.onResize(({ width, height }) => {
          silk.set({
            params: {
              aspect: height > 0 ? width / height : 1.5,
            },
          });
        });

        setWebgpuActive(true);

        const reduced = window.matchMedia(
          "(prefers-reduced-motion: reduce)"
        ).matches;

        if (reduced) {
          silk.draw(canvasSurface);

          return;
        }

        const gpuClock = clock(gpu);
        let elapsed = 0;

        loop = frameLoop(gpu, (frame) => {
          if (!inView || pausedRef.current) {
            return;
          }

          elapsed += Math.min(gpuClock.deltaTime, 0.05);
          pointer.x += (pointer.targetX - pointer.x) * 0.045;
          pointer.y += (pointer.targetY - pointer.y) * 0.045;

          const scrollRatio = Math.min(
            1,
            window.scrollY / Math.max(window.innerHeight, 1)
          );

          silk.set({
            params: {
              time: elapsed,
              pointerX: pointer.x,
              pointerY: pointer.y,
              scroll: scrollRatio,
            },
          });

          frame.pass(canvasSurface, silk);
        });
      };

      void mount();
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
      removePointer?.();
      loop?.stop();
      stopResize?.();
      disposeEffect?.();
      gpu?.dispose();
    };
  }, [variant]);

  return (
    <div
      className={cn(
        "archival-light-fallback pointer-events-none absolute inset-0 overflow-hidden",
        variant === "drop" && "archival-light-fallback-drop",
        className
      )}
      ref={containerRef}
    >
      <canvas
        aria-hidden="true"
        className={cn(
          "block size-full transition-opacity duration-700 ease-out",
          webgpuActive ? "opacity-100" : "opacity-0"
        )}
        ref={canvasRef}
      />
      {webgpuActive && !prefersReduced ? (
        <button
          aria-label={paused ? "Play ambient surface" : "Pause ambient surface"}
          className="border-hairline bg-surface-elevated/80 text-ink-muted hover:text-ink pointer-events-auto absolute right-4 bottom-4 z-10 inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 border px-2.5 text-xs backdrop-blur-xs transition-colors sm:min-h-9 sm:min-w-9"
          onClick={() => {
            setPaused((current) => !current);
          }}
          type="button"
        >
          {paused ? (
            <>
              <PlayIcon aria-hidden="true" className="size-3" weight="fill" />
              <span className="max-sm:sr-only">Play</span>
            </>
          ) : (
            <>
              <PauseIcon aria-hidden="true" className="size-3" weight="fill" />
              <span className="max-sm:sr-only">Pause</span>
            </>
          )}
        </button>
      ) : null}
    </div>
  );
}
