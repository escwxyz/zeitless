import type { CollectionAfterChangeHook } from "payload";

import { COMMERCE_CONTEXT } from "@/modules/ecommerce/commerce/commerce.access";
import { loadCommerce } from "@/modules/ecommerce/commerce/load-commerce";
import type { Withdrawal } from "@/payload-types";

const isSet = <T>(value: T | null | undefined): value is T =>
  value !== null && value !== undefined;

// Once the returned Pieces are back, the commerce module refunds the Customer and puts each
// Piece where Staff decided. It does this once: a settled Withdrawal has `refundedAt`.
export const settleOnReceipt: CollectionAfterChangeHook<Withdrawal> = async ({
  doc,
  req,
}) => {
  if (
    req.context[COMMERCE_CONTEXT] === true ||
    !isSet(doc.receivedAt) ||
    isSet(doc.refundedAt)
  ) {
    return doc;
  }

  const commerce = await loadCommerce();

  return await commerce.settleWithdrawal(doc.id);
};
