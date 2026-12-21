import type { CollectionBeforeChangeHook, ValidationFieldError } from "payload";
import { ValidationError } from "payload";

import { relationId } from "@/lib/relations";
import { COMMERCE_CONTEXT } from "@/modules/ecommerce/commerce/commerce.access";
import type { Piece } from "@/payload-types";

import { staffMoveError } from "./piece-state";

const LISTING_REQUIREMENTS: readonly { path: keyof Piece; label: string }[] = [
  { path: "photos", label: "at least one photo" },
  { path: "brands", label: "at least one Brand" },
  { path: "category", label: "a Category" },
  { path: "sizeLabel", label: "a Size Label" },
  { path: "condition", label: "a Condition" },
  { path: "fit", label: "a Fit" },
  { path: "price", label: "a Price" },
  { path: "cost", label: "a Cost" },
];

const isMissing = (value: Piece[keyof Piece] | undefined) =>
  value === null ||
  value === undefined ||
  value === "" ||
  (Array.isArray(value) && value.length === 0);

export const checkState: CollectionBeforeChangeHook<Piece> = async ({
  data,
  originalDoc,
  req,
}) => {
  const errors: ValidationFieldError[] = [];
  // On update `data` holds only the submitted fields
  const piece: Partial<Piece> = { ...originalDoc, ...data };
  const from = originalDoc?.state ?? "draft";
  const to = piece.state ?? "draft";

  if (req.context[COMMERCE_CONTEXT] !== true) {
    const dropId = relationId(piece.drop);

    const drop =
      dropId === undefined
        ? null
        : await req.payload.findByID({
            collection: "drops",
            id: dropId,
            depth: 0,
            overrideAccess: true,
            req,
          });

    const message = staffMoveError({
      from,
      to,
      inUnreleasedDrop:
        drop !== null &&
        (drop.releasedAt === null || drop.releasedAt === undefined),
    });

    if (message !== null) {
      errors.push({ path: "state", message });
    }
  }

  if (to !== "draft") {
    for (const { path, label } of LISTING_REQUIREMENTS) {
      if (isMissing(piece[path])) {
        errors.push({
          path,
          message: `A Piece needs ${label} before it leaves Draft.`,
        });
      }
    }
  }

  if (errors.length > 0) {
    throw new ValidationError({ collection: "pieces", errors, req });
  }

  return data;
};
