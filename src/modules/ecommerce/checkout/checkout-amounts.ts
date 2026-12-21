import type { Currency } from "@/modules/ecommerce/pricing/currencies";
import { convertedPrice } from "@/modules/ecommerce/pricing/prices";
import type { Piece } from "@/payload-types";

export function checkoutAmounts(
  pieceIds: string[],
  byId: ReadonlyMap<string, Piece>,
  currency: Currency,
  rate: number,
  shippingAmount: number
) {
  const lines = pieceIds.map((id) => {
    const baseAmount = byId.get(id)!.price ?? 0;

    return {
      piece: id,
      baseAmount,
      amount: convertedPrice(baseAmount, currency, rate),
    };
  });

  const total =
    lines.reduce((sum, { amount }) => sum + amount, 0) + shippingAmount;

  return { lines, total };
}
