import type { CollectionBeforeChangeHook } from "payload";
import { ValidationError } from "payload";

import type { Drop } from "@/payload-types";

export const keepReleaseTime: CollectionBeforeChangeHook<Drop> = ({
  data,
  originalDoc,
  req,
}) => {
  const releasedAt = originalDoc?.releasedAt;

  const moved =
    data.releaseAt !== undefined &&
    originalDoc !== undefined &&
    new Date(data.releaseAt).getTime() !==
      new Date(originalDoc.releaseAt).getTime();

  if (releasedAt !== null && releasedAt !== undefined && moved) {
    throw new ValidationError({
      collection: "drops",
      errors: [
        {
          path: "releaseAt",
          message: "A released Drop's release time can't change.",
        },
      ],
      req,
    });
  }

  return data;
};
