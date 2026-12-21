import type { BasePayload } from "payload";

import { relationId } from "@/lib/relations";
import {
  findPieces,
  linePieces,
} from "@/modules/ecommerce/catalogue/pieces.server";
import { asCommerce } from "@/modules/ecommerce/commerce/commerce.access";
import type { Piece } from "@/payload-types";

/** Pieces this Customer has bought from a Drop, in Orders that weren't cancelled. */
async function boughtFromDrop(
  payload: BasePayload,
  email: string,
  dropId: string
) {
  const [{ docs: checkouts }, { docs: cancelled }] = await Promise.all([
    payload.find({
      collection: "checkouts",
      where: {
        and: [{ email: { equals: email } }, { state: { equals: "completed" } }],
      },
      depth: 0,
      pagination: false,
      select: { lines: true },
      ...asCommerce,
    }),
    payload.find({
      collection: "orders",
      where: {
        and: [{ email: { equals: email } }, { state: { equals: "cancelled" } }],
      },
      depth: 0,
      pagination: false,
      select: { checkout: true },
      ...asCommerce,
    }),
  ]);

  const cancelledCheckouts = new Set(
    cancelled.map(({ checkout }) => relationId(checkout))
  );

  const bought = checkouts
    .filter(({ id }) => !cancelledCheckouts.has(id))
    .flatMap(({ lines }) => linePieces(lines));

  const pieces = await findPieces(payload, bought);

  return pieces.filter((piece) => relationId(piece.drop) === dropId).length;
}

/** The first Drop whose Drop Limit the Cart would break, counting what was bought before. */
export async function dropLimitBreach(
  payload: BasePayload,
  email: string,
  pieces: readonly Piece[]
) {
  const inCart = new Map<string, number>();

  for (const piece of pieces) {
    const dropId = relationId(piece.drop);

    if (dropId !== undefined) {
      inCart.set(dropId, (inCart.get(dropId) ?? 0) + 1);
    }
  }

  const breaches = await Promise.all(
    [...inCart].map(async ([dropId, count]) => {
      const drop = await payload.findByID({
        collection: "drops",
        id: dropId,
        depth: 0,
        ...asCommerce,
      });

      if (drop.dropLimit === null || drop.dropLimit === undefined) {
        return null;
      }

      const alreadyBought = await boughtFromDrop(payload, email, dropId);

      return alreadyBought + count > drop.dropLimit
        ? {
            kind: "drop-limit" as const,
            drop: { id: drop.id, name: drop.name },
            limit: drop.dropLimit,
            alreadyBought,
          }
        : null;
    })
  );

  return breaches.find((breach) => breach !== null) ?? null;
}
