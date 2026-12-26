import { useMemo, useSyncExternalStore } from "react";

const tick = (intervalMs: number) => (onTick: () => void) => {
  const timer = setInterval(onTick, intervalMs);

  return () => {
    clearInterval(timer);
  };
};

// Rounded to the interval, so the snapshot holds still between ticks
const rounded = (time: number, intervalMs: number) =>
  Math.floor(time / intervalMs) * intervalMs;

/**
 * The current time, ticking every `intervalMs`. The server and hydration render `initial`, so
 * both agree; after that it follows the clock.
 */
export function useNow(initial: number, intervalMs = 1000): number {
  const subscribe = useMemo(() => tick(intervalMs), [intervalMs]);

  return useSyncExternalStore(
    subscribe,
    () => rounded(Date.now(), intervalMs),
    () => initial
  );
}

/** How far the server's clock was ahead of this browser's, by the time the data was read. */
const offsets = new Map<string, number>();

function offsetFor(readAt: string): number {
  const known = offsets.get(readAt);

  if (known !== undefined) {
    return known;
  }

  const offset = Date.parse(readAt) - Date.now();
  offsets.set(readAt, offset);

  return offset;
}

/**
 * The server's time, from when the data was read, so a wrong clock here can't release a Drop
 * early. It errs late by the page's load time, never early.
 */
export function useServerNow(readAt: string, intervalMs = 1000): number {
  const subscribe = useMemo(() => tick(intervalMs), [intervalMs]);

  return useSyncExternalStore(
    subscribe,
    () => rounded(Date.now() + offsetFor(readAt), intervalMs),
    () => Date.parse(readAt)
  );
}
