import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

const GLYPHS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ/";
const DURATION_MS = 260;

/** `value` part-way through scrambling: settled up to `progress`, random glyphs after. */
export function scrambled(
  value: string,
  progress: number,
  random = Math.random
) {
  const settled = Math.floor(progress * value.length);

  return value
    .split("")
    .map((char, index) =>
      index < settled || char === " "
        ? char
        : (GLYPHS[Math.floor(random() * GLYPHS.length)] ?? char)
    )
    .join("");
}

/**
 * Mono text that scrambles through glyphs and settles left to right when its value changes
 * (DESIGN.md §6). The first render shows the value as is.
 */
export function ScrambleText({
  value,
  className,
}: {
  value: string;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const [frame, setFrame] = useState({ value, shown: value });
  const last = useRef(value);

  useEffect(() => {
    let request = 0;

    // Only a change scrambles: never the first render
    if (reduced !== true && last.current !== value) {
      last.current = value;
      const start = performance.now();

      const tick = (time: number) => {
        const progress = Math.min(1, (time - start) / DURATION_MS);

        setFrame({ value, shown: scrambled(value, progress) });

        if (progress < 1) {
          request = requestAnimationFrame(tick);
        }
      };

      request = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(request);
    };
  }, [value, reduced]);

  // Until the first frame for a new value, and with reduced motion, show it as is
  const shown = reduced !== true && frame.value === value ? frame.shown : value;

  return (
    <span className={className}>
      <span className="sr-only">{value}</span>
      <span aria-hidden>{shown}</span>
    </span>
  );
}
