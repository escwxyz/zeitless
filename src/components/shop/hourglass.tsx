/** A pair of tapered strokes, with daylight between them at the waist. */
export function Hourglass({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="currentColor"
      viewBox="0 0 42 52"
    >
      <path d="M5 4C11 1 32 1 38 3C37 15 28 22 22 27S8 37 6 48Q20 46 37 48C31 51 10 51 4 49C5 37 14 30 20 25S34 15 36 4Q22 6 5 4Z" />
      <path d="M5 4C6 12 13 17 19 20L16 22C10 17 5 12 5 4ZM37 48C36 40 29 35 23 32L26 30C32 35 37 40 37 48Z" />
      <path d="M13 11C18 13 24 10 30 10Q28 14 21 18Q16 15 13 11ZM11 45Q21 37 31 45Q21 44 11 45Z" />
      <circle cx="21" cy="33" r="1.25" />
      <circle cx="21" cy="38" r=".95" />
    </svg>
  );
}
