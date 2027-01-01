import { relationId } from "@/lib/relations";
import type { Currency } from "@/modules/ecommerce/pricing/currencies";
import type { Money } from "@/modules/ecommerce/pricing/money";
import { convertedPrice } from "@/modules/ecommerce/pricing/prices";
import type { DropsSelect, Piece, PiecesSelect } from "@/payload-types";

import { PIECE_STATE_LABELS } from "./piece-state";
import type { PieceState } from "./piece-state";

export interface DropSummary {
  name: string;
  slug: string;
  releaseAt: string;
  releasedAt: string | null;
}

/** What the storefront reads of a Drop to announce it. */
export const DROP_SUMMARY_FIELDS = {
  name: true,
  slug: true,
  releaseAt: true,
  releasedAt: true,
} as const satisfies DropsSelect;

/**
 * What the storefront reads of a Piece. Cost, Price history, the Checkout holding it and the
 * Staff who edited it are never read, on top of the access rules that hide them.
 */
export const PIECE_FIELDS = {
  state: true,
  slug: true,
  title: true,
  photos: true,
  description: true,
  brands: true,
  category: true,
  drop: true,
  styles: true,
  season: true,
  era: true,
  sizeLabel: true,
  condition: true,
  fit: true,
  conditionNote: true,
  measurements: true,
  price: true,
} as const satisfies PiecesSelect;

export type PublicPiece = Pick<Piece, "id" | keyof typeof PIECE_FIELDS>;

/** Values looked up once for a page of Pieces. */
export interface PieceLookups {
  previousPrices: ReadonlyMap<string, number | null>;
  brands: ReadonlyMap<string, string>;
  categories: ReadonlyMap<string, string>;
  styles: ReadonlyMap<string, string>;
  measurementNames: ReadonlyMap<string, string>;
  photos: ReadonlyMap<string, { url: string; alt: string }>;
  drops: ReadonlyMap<string, DropSummary>;
}

/** A Piece as a Customer sees it. A Sold or Retired Piece has no price. */
export interface PieceView {
  id: string;
  slug: string;
  title: string;
  state: PieceState;
  stateLabel: string;
  photos: { url: string; alt: string }[];
  brands: string[];
  category: string | null;
  styles: string[];
  season: string | null;
  era: string | null;
  sizeLabel: string;
  condition: string;
  conditionNote: string | null;
  fit: string | null;
  measurements: { name: string; cm: number }[];
  description: string | null;
  price: Money | null;
  previousPrice: Money | null;
  /** Someone else is checking out with it; it may become available again. */
  reserved: boolean;
  buyable: boolean;
  drop: DropSummary | null;
}

/** States in which a Customer sees a Piece's Price. */
export const PRICED_STATES: ReadonlySet<PieceState> = new Set([
  "scheduled",
  "available",
  "held",
]);

const CONDITION_LABELS: Record<Piece["condition"], string> = {
  deadstock: "Deadstock",
  "like-new": "Like new",
  good: "Good",
  worn: "Worn",
};

const FIT_LABELS: Record<NonNullable<Piece["fit"]>, string> = {
  menswear: "Menswear",
  womenswear: "Womenswear",
  unisex: "Unisex",
};

export function seasonLabel(season: Piece["season"]): string | null {
  const year = season?.year;
  const half = season?.half;

  return year === null ||
    year === undefined ||
    half === null ||
    half === undefined
    ? null
    : `${year}${half.toUpperCase()}`;
}

const uniqueIds = (values: (string | { id: string } | null | undefined)[]) => [
  ...new Set(values.flatMap((value) => relationId(value) ?? [])),
];

/** The IDs each of a Piece's relationships points to. */
export function relatedIds(pieces: readonly PublicPiece[]) {
  return {
    brands: uniqueIds(pieces.flatMap(({ brands }) => brands ?? [])),
    categories: uniqueIds(pieces.map(({ category }) => category)),
    styles: uniqueIds(pieces.flatMap(({ styles }) => styles ?? [])),
    photos: uniqueIds(pieces.flatMap(({ photos }) => photos ?? [])),
    drops: uniqueIds(pieces.map(({ drop }) => drop)),
  };
}

const names = (
  values: readonly (string | { id: string })[] | null | undefined,
  lookup: ReadonlyMap<string, string>
) => (values ?? []).flatMap((value) => lookup.get(relationId(value)!) ?? []);

/** How a Customer paying in `currency`, at `rate`, sees a Piece. */
export function pieceView(
  piece: PublicPiece,
  lookups: PieceLookups,
  currency: Currency,
  rate: number
): PieceView {
  const priced = PRICED_STATES.has(piece.state);

  const money = (cents: number | null | undefined): Money | null =>
    priced && cents !== null && cents !== undefined
      ? { amount: convertedPrice(cents, currency, rate), currency }
      : null;

  const categoryId = relationId(piece.category);
  const dropId = relationId(piece.drop);

  return {
    id: piece.id,
    slug: piece.slug,
    title: piece.title,
    state: piece.state,
    stateLabel:
      piece.state === "held" ? "Reserved" : PIECE_STATE_LABELS[piece.state],
    photos: (piece.photos ?? []).flatMap(
      (photo) => lookups.photos.get(relationId(photo)!) ?? []
    ),
    brands: names(piece.brands, lookups.brands),
    category:
      categoryId === undefined
        ? null
        : (lookups.categories.get(categoryId) ?? null),
    styles: names(piece.styles, lookups.styles),
    season: seasonLabel(piece.season),
    era: piece.era ?? null,
    sizeLabel: piece.sizeLabel,
    condition: CONDITION_LABELS[piece.condition],
    conditionNote: piece.conditionNote ?? null,
    fit:
      piece.fit === null || piece.fit === undefined
        ? null
        : FIT_LABELS[piece.fit],
    measurements: (piece.measurements ?? []).flatMap(({ name: nameId, cm }) => {
      const name = lookups.measurementNames.get(relationId(nameId)!);

      return name === undefined ? [] : [{ name, cm }];
    }),
    description: piece.description ?? null,
    price: money(piece.price),
    previousPrice: money(lookups.previousPrices.get(piece.id)),
    reserved: piece.state === "held",
    buyable: piece.state === "available",
    drop: dropId === undefined ? null : (lookups.drops.get(dropId) ?? null),
  };
}
