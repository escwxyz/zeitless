import { useEffect, useState } from "react";
import type { RefObject } from "react";

/** Whether an element is off screen. False until measured, so nothing flashes on load. */
export function useOffScreen(
  ref: RefObject<HTMLElement | null>,
  rootMargin?: string
): boolean {
  const [offScreen, setOffScreen] = useState(false);

  useEffect(() => {
    const element = ref.current;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setOffScreen(entry !== undefined && !entry.isIntersecting);
      },
      { rootMargin }
    );

    if (element !== null) {
      observer.observe(element);
    }

    return () => {
      observer.disconnect();
    };
  }, [ref, rootMargin]);

  return offScreen;
}
