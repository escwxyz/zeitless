import type { BasePayload } from "payload";

import { pieceKeywords } from "./search.hook";

const asSearch = { overrideAccess: true } as const;

/** Brings a Piece's keywords up to date after something they name got another name. */
export async function refreshPieceKeywords(
  payload: BasePayload,
  id: string
): Promise<void> {
  const piece = await payload.findByID({
    collection: "pieces",
    id,
    select: {
      title: true,
      era: true,
      brands: true,
      category: true,
      styles: true,
    },
    depth: 0,
    disableErrors: true,
    ...asSearch,
  });

  if (piece === null) {
    return;
  }

  await payload.update({
    collection: "search",
    where: {
      and: [
        { "doc.relationTo": { equals: "pieces" } },
        { "doc.value": { equals: id } },
      ],
    },
    data: { keywords: await pieceKeywords(payload, piece) },
    depth: 0,
    ...asSearch,
  });
}
