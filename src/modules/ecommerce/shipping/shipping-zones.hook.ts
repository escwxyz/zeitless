import type { CollectionBeforeDeleteHook } from "payload";
import { APIError } from "payload";

/**
 * Checkouts and Orders keep the Shipping Zone they were charged for, even a Checkout nobody paid, so
 * the database refuses to delete it. This tells Staff why, and what to do instead.
 */
export const keepUsedZones: CollectionBeforeDeleteHook = async ({
  id,
  req,
}) => {
  const [checkouts, orders] = await Promise.all(
    (["checkouts", "orders"] as const).map(
      async (collection) =>
        await req.payload.count({
          collection,
          where: { shippingZone: { equals: id } },
          overrideAccess: true,
          req,
        })
    )
  );

  if (checkouts.totalDocs > 0 || orders.totalDocs > 0) {
    throw new APIError(
      `This Shipping Zone can't be deleted because Checkouts (${checkouts.totalDocs}) or Orders (${orders.totalDocs}) have used it. Turn off "Active" to stop shipping there.`,
      409
    );
  }
};
