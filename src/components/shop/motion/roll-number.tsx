import { cn } from "@/lib/utils";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

/**
 * A number whose digits roll vertically to their new value (DESIGN.md §6). Screen readers get
 * the plain value.
 */
export function RollNumber({
  value,
  pad = 0,
  className,
}: {
  value: number;
  pad?: number;
  className?: string;
}) {
  const text = String(Math.max(0, Math.round(value))).padStart(pad, "0");

  // Each digit keeps its place counted from the right, so a growing number rolls in place
  const places = text.split("").map((char, index) => ({
    digit: Number(char),
    place: text.length - index,
  }));

  return (
    <span className={cn("tabular inline-flex", className)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden className="inline-flex">
        {places.map(({ digit, place }) => (
          <span
            className="relative inline-block h-lh overflow-hidden"
            key={place}
          >
            <span className="roll-strip flex flex-col" style={{ "--d": digit }}>
              {DIGITS.map((shown) => (
                <span className="h-lh" key={shown}>
                  {shown}
                </span>
              ))}
            </span>
          </span>
        ))}
      </span>
    </span>
  );
}
