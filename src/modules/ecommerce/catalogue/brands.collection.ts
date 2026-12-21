import type { CollectionConfig } from "payload";

import { anyone, isAdmin, isStaff } from "@/modules/system/auth/auth.access";

// A label that made a Piece. A collaboration is a Piece with several Brands.
export const Brands: CollectionConfig = {
  slug: "brands",
  admin: {
    group: "Catalogue",
    useAsTitle: "name",
    defaultColumns: ["name", "slug"],
  },
  access: {
    read: anyone,
    create: isStaff,
    update: isStaff,
    delete: isAdmin,
  },
  fields: [
    { name: "name", type: "text", required: true, unique: true },
    { name: "slug", type: "slug", useAsSlug: "name" },
  ],
};
