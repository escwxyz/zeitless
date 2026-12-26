import type { CollectionConfig } from "payload";

import { anyone, isAdmin } from "@/modules/system/auth/auth.access";

// The kind of garment or accessory a Piece is, in a short fixed hierarchy (for example
// Outerwear > Jackets). Only Admins change it, so the hierarchy stays fixed.
export const Categories: CollectionConfig = {
  slug: "categories",
  admin: {
    group: "Catalogue",
    useAsTitle: "name",
    defaultColumns: ["name", "parent", "slug"],
  },
  access: {
    read: anyone,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  versions: false,
  fields: [
    { name: "name", type: "text", required: true },
    { name: "slug", type: "slug", useAsSlug: "name" },
    {
      name: "parent",
      type: "relationship",
      relationTo: "categories",
      admin: { position: "sidebar" },
      // A Category can't be its own parent
      filterOptions: ({ id }) =>
        id === undefined ? true : { id: { not_equals: id } },
    },
  ],
};
