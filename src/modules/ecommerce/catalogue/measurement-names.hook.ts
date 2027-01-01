import type { CollectionBeforeDeleteHook } from "payload";
import { APIError } from "payload";

/**
 * A measurement means nothing without its name, so the database refuses to delete a name Pieces
 * use. This tells Staff why.
 */
export const keepUsedNames: CollectionBeforeDeleteHook = async ({
  id,
  req,
}) => {
  const { totalDocs } = await req.payload.count({
    collection: "pieces",
    where: { "measurements.name": { equals: id } },
    overrideAccess: true,
    req,
  });

  if (totalDocs > 0) {
    throw new APIError(
      `This Measurement Name can't be deleted because Pieces (${totalDocs}) use it. Rename it, or remove it from them first.`,
      409
    );
  }
};
