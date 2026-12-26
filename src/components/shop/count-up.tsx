import { animate } from "motion/react";
import { useEffect, useRef } from "react";

const pad = (value: number, digits: number) =>
  String(Math.round(value)).padStart(digits, "0");

/**
 * A number that counts up from zero once, when it first shows. The server renders the final
 * number, so it reads right without JavaScript or with reduced motion.
 */
export function CountUp({
  value,
  digits = 3,
  className,
}: {
  value: number;
  digits?: number;
  className?: string;
}) {
  const number = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = number.current;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

    const counting = animate(still ? value : 0, value, {
      duration: 0.55,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        if (element !== null) {
          element.textContent = pad(latest, digits);
        }
      },
    });

    return () => {
      counting.stop();
    };
  }, [value, digits]);

  return (
    <span className={className}>
      <span className="sr-only">{value}</span>
      <span aria-hidden ref={number}>
        {pad(value, digits)}
      </span>
    </span>
  );
}
