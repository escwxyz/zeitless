import type { CollectionConfig } from "payload";

import { anyone, isAdmin, isStaff } from "@/modules/system/auth/auth.access";

// An aesthetic a Piece belongs to, such as gorpcore or techwear. A Piece can have several.
export const Styles: CollectionConfig = {
  slug: "styles",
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
    { name: "slug", type: "slug", useAsSlug: "name" },
  ],
};
