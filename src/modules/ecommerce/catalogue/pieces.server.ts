import type { BasePayload } from "payload";

import { relationId } from "@/lib/relations";
import type { Checkout, Piece } from "@/payload-types";

export const linePieces = (lines: Checkout["lines"]) =>
  lines.map(({ piece }) => relationId(piece)!);

export async function findPieces(
  payload: BasePayload,
  ids: readonly string[]
): Promise<Piece[]> {
  if (ids.length === 0) {
    return [];
  }

  const { docs } = await payload.find({
    collection: "pieces",
    where: { id: { in: [...ids] } },
    depth: 0,
    pagination: false,
    overrideAccess: true,
  });

  return docs;
}
