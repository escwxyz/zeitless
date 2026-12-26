export const PIECE_STATES = [
  "draft",
  "scheduled",
  "available",
  "held",
  "sold",
  "retired",
] as const;

export type PieceState = (typeof PIECE_STATES)[number];

export const PIECE_STATE_LABELS: Record<PieceState, string> = {
  draft: "Draft",
  scheduled: "Scheduled",
  available: "Available",
  held: "Held",
  sold: "Sold",
  retired: "Retired",
};

/** States in which Customers can see a Piece. */
export const PUBLIC_PIECE_STATES: readonly PieceState[] = [
  "scheduled",
  "available",
  "held",
  "sold",
  "retired",
];

/** States of a Piece Customers can browse and, unless it is Held, buy. */
export const LISTED_PIECE_STATES: readonly PieceState[] = ["available", "held"];

/** States of a Piece that is off sale for good and stays visible in the archive. */
export const ARCHIVED_PIECE_STATES: readonly PieceState[] = ["sold", "retired"];

/**
 * The moves Staff may make by hand. Holding, selling, releasing a Drop and taking a Piece back
 * after a cancellation or Withdrawal belong to the commerce module.
 */
const STAFF_MOVES: Readonly<Record<PieceState, readonly PieceState[]>> = {
  draft: ["available", "scheduled"],
  scheduled: ["draft"],
  available: ["draft", "retired"],
  held: [],
  sold: [],
  retired: ["available"],
};

export interface PieceMove {
  from: PieceState;
  to: PieceState;
  /** Whether the Piece belongs to a Drop that has not been released yet. */
  inUnreleasedDrop: boolean;
}

/** Why Staff may not make a move, or `null` if they may. */
export function staffMoveError({
  from,
  to,
  inUnreleasedDrop,
}: PieceMove): string | null {
  if (to === "scheduled" && !inUnreleasedDrop) {
    return "Only a Piece in a Drop that has not been released yet can be Scheduled.";
  }

  if (from === "draft" && to === "available" && inUnreleasedDrop) {
    return "This Piece is in an upcoming Drop: Schedule it, or remove it from the Drop first.";
  }

  if (from === to) {
    return null;
  }

  if (STAFF_MOVES[from].includes(to)) {
    return null;
  }

  return `A ${PIECE_STATE_LABELS[from]} Piece cannot be made ${PIECE_STATE_LABELS[to]} by hand.`;
}
