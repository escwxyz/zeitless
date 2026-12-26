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
  versions: false,
  fields: [
    { name: "name", type: "text", required: true, unique: true },
    {
      name: "image",
      type: "upload",
      relationTo: "images",
      required: false,
      hasMany: false,
    },
    { name: "description", type: "textarea", required: true },
    { name: "slug", type: "slug", useAsSlug: "name" },
    {
      name: "website",
      type: "text",
      required: false,
      admin: {
        description: "The Brand's official website.",
        placeholder: "https://...",
        position: "sidebar",
      },
    },
  ],
};
