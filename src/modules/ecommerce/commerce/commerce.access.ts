/**
 * Set on `req.context` by the commerce module when it moves a Piece between states, so the
 * checks on moves Staff make by hand don't apply to it.
 */
export const COMMERCE_CONTEXT = "commerce";

/** Set on `req.context` by the commerce module to date a Price change by its own clock. */
export const PRICE_CHANGED_AT_CONTEXT = "priceChangedAt";

/**
 * Local API options for the commerce module's own reads and writes: access is overridden, and
 * the context lets collection hooks tell the commerce module from Staff editing in the admin.
 */
export const asCommerce = {
  overrideAccess: true,
  context: { [COMMERCE_CONTEXT]: true },
} as const;
