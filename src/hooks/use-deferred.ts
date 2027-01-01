import { useEffect, useState } from "react";

/** Calls back once the page has loaded and the browser has nothing better to do. */
function whenIdle(onIdle: () => void): () => void {
  let cancel: (() => void) | undefined;

  const wait = () => {
    // Older versions of Safari have no idle callback
    if ("requestIdleCallback" in window) {
      const idle = requestIdleCallback(onIdle, { timeout: 2000 });

      cancel = () => {
        cancelIdleCallback(idle);
      };
    } else {
      const timer = setTimeout(onIdle, 200);

      cancel = () => {
        clearTimeout(timer);
      };
    }
  };

  if (document.readyState === "complete") {
    wait();
  } else {
    addEventListener("load", wait, { once: true });
  }

  return () => {
    removeEventListener("load", wait);
    cancel?.();
  };
}

/**
 * Whether to render a lazy component the page can start without, such as a closed drawer: from the
 * first time it is `wanted`. Its code is fetched before that, once the page has loaded and is idle.
 * That may fail quietly, as nobody is waiting for it yet.
 */
export function useDeferred(
  { preload }: { preload?: () => Promise<void> | undefined },
  wanted: boolean
): boolean {
  const [ready, setReady] = useState(wanted);

  if (wanted && !ready) {
    setReady(true);
  }

  useEffect(
    () =>
      whenIdle(() => {
        void preload?.();
      }),
    [preload]
  );

  return ready;
}
