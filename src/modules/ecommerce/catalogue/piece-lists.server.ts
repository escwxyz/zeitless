import { env } from "cloudflare:workers";
import type { BasePayload } from "payload";

import { asVisitor } from "@/lib/visitor.access";
import {
  FIVE_MINUTES,
  keep,
} from "@/modules/system/kept-data/kept-data.server";

import { d1PieceLists } from "./piece-lists.d1";
import type { PieceFilter, PieceRange } from "./piece-lists.d1";
import { PIECE_FIELDS } from "./piece-view";
import type { PublicPiece } from "./piece-view";

const PAGE_SIZE = 24;

/** These Pieces as a visitor may see them, in the order of their IDs. */
export async function piecesById(
  payload: BasePayload,
  ids: readonly string[]
): Promise<PublicPiece[]> {
  if (ids.length === 0) {
    return [];
  }

  const { docs } = await payload.find({
    collection: "pieces",
    where: { id: { in: [...ids] } },
    select: PIECE_FIELDS,
    depth: 0,
    pagination: false,
    ...asVisitor,
  });

  const byId = new Map(docs.map((doc) => [doc.id, doc]));

  return ids.flatMap((id) => byId.get(id) ?? []);
}

/** The first Pieces of a list. */
export async function findPieces(
  payload: BasePayload,
  filter: PieceFilter,
  range: PieceRange
): Promise<PublicPiece[]> {
  return await piecesById(
    payload,
    await d1PieceLists(env.DATABASE).ids(filter, range)
  );
}

/**
 * How many Pieces a list has. Counting reads every match, for a number that is only shown, so it
 * may be a few minutes old.
 */
export const countPieces = keep(
  { of: [], atMost: FIVE_MINUTES, entries: 100 },
  async (_payload, filter: PieceFilter) =>
    await d1PieceLists(env.DATABASE).count(filter)
);

/** How many Pieces there are in all, given how many a page found. Counts only if it has to. */
async function totalGiven(
  payload: BasePayload,
  filter: PieceFilter,
  { found, offset }: { found: number; offset: number }
): Promise<number> {
  const seen = offset + found;
  const isLastPage = found < PAGE_SIZE && (found > 0 || offset === 0);

  if (isLastPage) {
    countPieces.put(seen, filter);

    return seen;
  }

  if (found === 0) {
    // Past the end, where a number that is too high would offer pages that are gone
    const total = await d1PieceLists(env.DATABASE).count(filter);
    countPieces.put(total, filter);

    return total;
  }

  return Math.max(seen, await countPieces(payload, filter));
}

/** One page of a list, with its page numbers. */
export async function pageOfPieces(
  payload: BasePayload,
  filter: PieceFilter,
  order: PieceRange["order"],
  page = 1
) {
  const offset = (page - 1) * PAGE_SIZE;

  const ids = await d1PieceLists(env.DATABASE).ids(filter, {
    order,
    limit: PAGE_SIZE,
    offset,
  });

  const [docs, totalPieces] = await Promise.all([
    piecesById(payload, ids),
    totalGiven(payload, filter, { found: ids.length, offset }),
  ]);

  return {
    docs,
    pagination: {
      page,
      totalPages: Math.max(1, Math.ceil(totalPieces / PAGE_SIZE)),
      totalPieces,
    },
  };
}
