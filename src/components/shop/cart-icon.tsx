/** A bag with the number of Pieces in the Cart printed on it. An empty Cart shows a plain bag. */
export function CartIcon({ count }: { count: number }) {
  return (
    <svg
      aria-hidden="true"
      className="tabular size-6"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      strokeWidth="1.125"
      viewBox="0 0 24 24"
    >
      <path d="M3 7.5h18v14H3z" />
      <path d="M8 7.5V6.25a4 4 0 0 1 8 0V7.5" />
      {count === 0 ? null : (
        <text
          fill="currentColor"
          fontSize="10"
          fontWeight="500"
          stroke="none"
          textAnchor="middle"
          x="12"
          y="18"
        >
          {count}
        </text>
      )}
    </svg>
  );
}
