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

/** The names of these Pieces' Brands, by Brand ID. */
export async function brandNames(
  payload: BasePayload,
  pieces: readonly Piece[]
): Promise<ReadonlyMap<string, string>> {
  const ids = pieces.flatMap(({ brands }) =>
    (brands ?? []).map((brand) => relationId(brand)!)
  );

  const { docs } = await payload.find({
    collection: "brands",
    where: { id: { in: [...new Set(ids)] } },
    select: { name: true },
    depth: 0,
    pagination: false,
    overrideAccess: true,
  });

  return new Map(docs.map(({ id, name }) => [id, name]));
}
