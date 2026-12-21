import type { CollectionBeforeChangeHook } from "payload";
import { z } from "zod";

import { PRICE_CHANGED_AT_CONTEXT } from "@/modules/ecommerce/commerce/commerce.access";
import type { Piece } from "@/payload-types";

const priceChangedAt = z.iso.datetime();

// The price history behind the Previous Price. It is rebuilt from the stored history on every
// save, so it can't be edited through the API.
export const recordPrice: CollectionBeforeChangeHook<Piece> = ({
  data,
  originalDoc,
  req,
}) => {
  const history = originalDoc?.priceHistory ?? [];
  const price = data.price ?? originalDoc?.price;
  const last = history.at(-1);

  const { data: changedAt } = priceChangedAt.safeParse(
    req.context[PRICE_CHANGED_AT_CONTEXT]
  );

  const from = changedAt ?? new Date().toISOString();

  data.priceHistory =
    price !== null && price !== undefined && price !== last?.price
      ? [...history, { price, from }]
      : history;

  return data;
};
