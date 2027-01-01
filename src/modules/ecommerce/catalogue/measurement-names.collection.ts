import type { CollectionConfig } from "payload";

import { anyone, isAdmin, isStaff } from "@/modules/system/auth/auth.access";

import { keepUsedNames } from "./measurement-names.hook";

// What can be measured on a Piece, such as pit to pit or the brim of a hat.
export const MeasurementNames: CollectionConfig = {
  slug: "measurement-names",
  labels: { singular: "Measurement Name", plural: "Measurement Names" },
  admin: {
    group: "Catalogue",
    useAsTitle: "name",
    defaultColumns: ["name", "updatedAt"],
  },
  defaultSort: "name",
  access: {
    read: anyone,
    create: isStaff,
    update: isStaff,
    delete: isAdmin,
  },
  hooks: {
    beforeDelete: [keepUsedNames],
  },
  versions: false,
  fields: [
    {
      name: "name",
      type: "text",
      required: true,
      unique: true,
      admin: {
        description:
          "For example Pit to pit. A new name shows on every Piece that uses it.",
      },
    },
  ],
};
