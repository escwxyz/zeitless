import type { BasePayload } from "payload";

import type { Clock } from "@/lib/clock";
import { CommerceError } from "@/modules/ecommerce/commerce/commerce-error";
import {
  PRICE_CHANGED_AT_CONTEXT,
  asCommerce,
} from "@/modules/ecommerce/commerce/commerce.access";
import type { Piece } from "@/payload-types";

export interface PriceReductionDeps {
  payload: BasePayload;
  clock: Clock;
}

export function createPriceReduction({ payload, clock }: PriceReductionDeps) {
  /** Lowers a Piece's Price. Its Previous Price follows from the price history. */
  return async function reducePrice(
    pieceId: string,
    newPrice: number
  ): Promise<Piece> {
    const piece = await payload.findByID({
      collection: "pieces",
      id: pieceId,
      depth: 0,
      ...asCommerce,
    });

    if (!Number.isInteger(newPrice) || newPrice <= 0) {
      throw new CommerceError(
        "invalid-price",
        "Enter a Price above 0, in whole cents."
      );
    }

    if (
      piece.price !== null &&
      piece.price !== undefined &&
      newPrice >= piece.price
    ) {
      throw new CommerceError(
        "not-a-reduction",
        "A Price Reduction must be lower than the current Price."
      );
    }

    if (piece.state === "sold" || piece.state === "retired") {
      throw new CommerceError("off-sale", "This Piece is no longer on sale.");
    }

    return await payload.update({
      collection: "pieces",
      id: pieceId,
      data: { price: newPrice },
      depth: 0,
      overrideAccess: true,
      context: {
        ...asCommerce.context,
        [PRICE_CHANGED_AT_CONTEXT]: clock.now().toISOString(),
      },
    });
  };
}
