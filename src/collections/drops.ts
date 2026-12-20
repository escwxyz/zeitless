import type {
  Access,
  CollectionBeforeChangeHook,
  CollectionConfig,
} from "payload";
import { ValidationError } from "payload";

import { writtenByCommerce } from "@/commerce/fields";
import { anyone, isStaff } from "@/lib/auth/access";
import { hasRole, STAFF_ROLES } from "@/lib/auth/roles";
import type { Drop } from "@/payload-types";

// A Drop keeps the record of when its Pieces were released, so only unreleased ones go
const deleteUnreleased: Access = ({ req }) =>
  hasRole(req.user, ...STAFF_ROLES) ? { releasedAt: { exists: false } } : false;

const keepReleaseTime: CollectionBeforeChangeHook<Drop> = ({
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

// A named batch of Pieces released together at an announced time. The commerce module releases
// it and sets `releasedAt`; after that its release time no longer changes.
export const Drops: CollectionConfig = {
  slug: "drops",
  admin: {
    group: "Catalogue",
    useAsTitle: "name",
    defaultColumns: ["name", "releaseAt", "releasedAt", "dropLimit"],
  },
  access: {
    read: anyone,
    create: isStaff,
    update: isStaff,
    delete: deleteUnreleased,
  },
  fields: [
    { name: "name", type: "text", required: true },
    { name: "slug", type: "slug", useAsSlug: "name" },
    {
      name: "releaseAt",
      type: "date",
      required: true,
      admin: {
        position: "sidebar",
        date: { pickerAppearance: "dayAndTime" },
        description:
          "When every Scheduled Piece in this Drop becomes Available.",
      },
    },
    {
      name: "releasedAt",
      type: "date",
      access: writtenByCommerce,
      admin: {
        position: "sidebar",
        readOnly: true,
        date: { pickerAppearance: "dayAndTime" },
        description: "Set when the Drop is released.",
      },
    },
    {
      name: "dropLimit",
      type: "number",
      min: 1,
      admin: {
        position: "sidebar",
        step: 1,
        description:
          "The most Pieces from this Drop one Customer may buy. Leave empty for no limit.",
      },
    },
    { name: "description", type: "textarea" },
    {
      name: "pieces",
      type: "join",
      collection: "pieces",
      on: "drop",
    },
  ],
  hooks: {
    beforeChange: [keepReleaseTime],
  },
};
