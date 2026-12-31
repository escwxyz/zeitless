import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";
import { formatMoney } from "@/modules/ecommerce/pricing/money";
import { pagePath } from "@/modules/system/site/page-paths";

import { writtenTime } from "./written-date";

const joined = (facts: readonly (string | null)[], separator: string) =>
  facts.filter((fact) => fact !== null && fact !== "").join(separator);

const priceOf = ({ previousPrice, price }: PieceView) =>
  price === null
    ? null
    : joined(
        [
          formatMoney(price),
          previousPrice === null ? null : `(was ${formatMoney(previousPrice)})`,
        ],
        " "
      );

/** "Reserved" and the like say little on their own. */
function availability({ buyable, drop, reserved, stateLabel }: PieceView) {
  if (buyable) {
    return "for sale";
  }

  if (reserved) {
    return "reserved: someone is paying for it now, it may become available again";
  }

  return stateLabel === "Scheduled"
    ? `not for sale yet${drop === null ? "" : `: part of the Drop “${drop.name}” on ${writtenTime(drop.releaseAt)}`}`
    : `${stateLabel.toLowerCase()}, no longer for sale`;
}

/** One line about a Piece, to choose from several. */
export const pieceLine = (piece: PieceView): string =>
  `- [${piece.title}](${pagePath("pieces", piece.slug)}): ${joined(
    [
      piece.brands.join(" x "),
      piece.category,
      `size ${piece.sizeLabel}`,
      priceOf(piece),
      availability(piece),
    ],
    ", "
  )}`;

/** Everything a visitor can read about a Piece. The facts come first, as a long text may be cut. */
export const pieceFacts = (piece: PieceView): string =>
  joined(
    [
      pieceLine(piece),
      `Condition: ${joined([piece.condition, piece.conditionNote], ". ")}`,
      piece.measurements.length === 0
        ? "Measurements: none given"
        : `Measurements: ${piece.measurements
            .map(({ cm, name }) => `${name} ${cm} cm`)
            .join(", ")}`,
      joined([piece.fit, piece.season, piece.era, ...piece.styles], ", "),
      piece.description,
    ],
    "\n"
  );
