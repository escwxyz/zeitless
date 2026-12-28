import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { RefObject } from "react";
import type { FrameLoopHandle, Gpu } from "vgpu";

import { cn } from "@/lib/utils";

import archivalSilkShader from "./archival-silk.wgsl";
import footerSilkShader from "./footer-silk.wgsl";
import {
  paintWordmark,
  wordmarkBindings,
  wordmarkBounds,
} from "./wordmark-mask";

const drag = (distance: number) =>
  Math.min(0.06, Math.max(-0.06, distance * 0.3));

const variants = { hero: 0, drop: 1, footer: 2 };

type ArchivalCanvasProps = { className?: string } & (
  | { variant?: "hero" | "drop"; wordmark?: never }
  | { variant: "footer"; wordmark: RefObject<SVGSVGElement | null> }
);

const loadRenderer = async () => await import("vgpu").catch(() => null);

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
  wordmark,
}: ArchivalCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const resumePoint = useRef<{ x: number; y: number } | null>(null);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  const prefersReduced = useSyncExternalStore(
    subscribeReducedMotion,
    readReducedMotion,
    () => true
  );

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
      !prefersReduced &&
      canvas !== null &&
      container !== null &&
      typeof navigator !== "undefined" &&
      "gpu" in navigator
    ) {
      let inView = false;
      let started = false;

      const pointer = { x: 0.62, y: 0.42, targetX: 0.62, targetY: 0.42 };

      let inside = false;

      const leave = () => {
        inside = false;
      };

      const onPointerMove = (event: PointerEvent) => {
        const rect = container.getBoundingClientRect();

        if (rect.width <= 0 || rect.height <= 0) {
          return;
        }

        inside = true;
        pointer.targetX = Math.min(
          1,
          Math.max(0, (event.clientX - rect.left) / rect.width)
        );
        pointer.targetY = Math.min(
          1,
          Math.max(0, (event.clientY - rect.top) / rect.height)
        );
      };

      const region = container.parentElement ?? container;
      region.addEventListener("pointermove", onPointerMove, {
        passive: true,
      });
      region.addEventListener("pointerleave", leave);
      region.addEventListener("pointercancel", leave);
      removePointer = () => {
        region.removeEventListener("pointerleave", leave);
        region.removeEventListener("pointercancel", leave);
        region.removeEventListener("pointermove", onPointerMove);
      };

      const mount = async () => {
        const svg = wordmark?.current;

        const [renderer, mask] = await Promise.all([
          loadRenderer(),
          svg ? paintWordmark(svg) : null,
        ]);

        if (variant === "footer" && !mask) {
          return;
        }

        if (cancelled || renderer === null) {
          return;
        }

        gpu = await renderer.init();

        if (cancelled) {
          gpu.dispose();
          gpu = null;

          return;
        }

        const canvasSurface = renderer.surface(gpu, canvas, { dpr: [1, 1.75] });
        const variantCode = variants[variant];
        const shader = mask ? footerSilkShader : archivalSilkShader;

        const pull = [0, 0, 0, 0];
        const wave = [0, 0, 5, 0];

        const bindings =
          svg && mask
            ? {
                pull,
                wave,
                ...wordmarkBindings(renderer, gpu, mask),
                bounds: wordmarkBounds(svg, container),
              }
            : {};

        const silk = renderer.effect(gpu, shader, {
          label: `archival-silk-${variant}`,
          set: {
            ...bindings,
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

        await silk.compile(canvasSurface);

        if (cancelled) {
          return;
        }

        let needsPaint = true;
        stopResize = canvasSurface.onResize(({ width, height }) => {
          needsPaint = true;

          if (svg) {
            silk.set({ bounds: wordmarkBounds(svg, container) });
          }

          silk.set({
            params: {
              aspect: height > 0 ? width / height : 1.5,
            },
          });
        });

        let firstFrame = true;

        const restoreOnLoss = async (device: Gpu) => {
          await device.lost;

          if (!cancelled) {
            delete container.dataset.rendered;
          }
        };

        void restoreOnLoss(gpu);

        const gpuClock = renderer.clock(gpu);
        let elapsed = 0;

        loop = renderer.frameLoop(
          gpu,
          (frame) => {
            if (!inView || (pausedRef.current && !needsPaint)) {
              return;
            }

            // On resize, repaint the frozen frame with the new wordmark bounds.
            if (!pausedRef.current) {
              const dt = Math.min(gpuClock.deltaTime, 0.05);
              elapsed += dt;
              const follow = svg ? 1 - Math.exp(-dt * 9) : 0.045;
              const dx = pointer.targetX - pointer.x;
              const dy = pointer.targetY - pointer.y;
              pointer.x += dx * follow;
              pointer.y += dy * follow;

              if (svg) {
                const [width, height] = canvasSurface.size;
                const ease = 1 - Math.exp(-dt * 4);

                pull[0] +=
                  (drag((dx * width) / Math.max(1, height)) - pull[0]) * ease;
                pull[1] += (drag(dy) - pull[1]) * ease;
                pull[2] += (Number(inside) - pull[2]) * ease;
                const point = resumePoint.current;

                if (point) {
                  wave[0] = point.x;
                  wave[1] = point.y;
                  wave[2] = 0;
                  resumePoint.current = null;
                }

                wave[2] = Math.min(5, wave[2] + dt);
                silk.set({ pull, wave });
              }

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
            }

            needsPaint = false;
            frame.pass(canvasSurface, silk);

            if (firstFrame) {
              firstFrame = false;
              container.dataset.rendered = "";
            }
          },
          { fps: variant === "footer" ? 30 : 0 }
        );
      };

      observer = new IntersectionObserver(([entry]) => {
        inView = entry?.isIntersecting ?? false;

        if (inView && !started) {
          started = true;
          void mount().catch(() => {
            // Keep the SVG and CSS surface if fonts or WebGPU are unavailable.
            gpu?.dispose();
          });
        }
      });
      observer.observe(container);
    }

    return () => {
      cancelled = true;

      if (container) {
        delete container.dataset.rendered;
      }

      observer?.disconnect();
      removePointer?.();
      loop?.stop();
      stopResize?.();
      disposeEffect?.();
      gpu?.dispose();
    };
  }, [variant, prefersReduced, wordmark]);

  const action = paused
    ? "Resume background animation"
    : "Pause background animation";

  return (
    <div
      className={cn(
        "archival-light-fallback pointer-events-none absolute inset-0 overflow-hidden",
        variant === "drop" && "archival-light-fallback-drop",
        variant === "footer" && "footer-light",
        className
      )}
      ref={containerRef}
    >
      <canvas aria-hidden="true" className="block size-full" ref={canvasRef} />
      <button
        aria-label={action}
        className="ambient-toggle group pointer-events-auto absolute inset-0 cursor-pointer focus-visible:-outline-offset-4"
        onClick={(event) => {
          if (paused && wordmark && event.detail > 0) {
            const rect = event.currentTarget.getBoundingClientRect();
            resumePoint.current = {
              x: (event.clientX - rect.left) / rect.width,
              y: (event.clientY - rect.top) / rect.height,
            };
          }

          setPaused((current) => !current);
        }}
        title={action}
        type="button"
      >
        <span
          aria-hidden="true"
          className="bg-surface text-ink absolute top-4 right-4 hidden px-3 py-2 text-sm group-focus-visible:block"
        >
          {paused ? "Resume" : "Pause"}
        </span>
      </button>
    </div>
  );
}
