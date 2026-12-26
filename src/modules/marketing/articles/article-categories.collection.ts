import type { CollectionConfig } from "payload";

import { anyone, isAdmin, isStaff } from "@/modules/system/auth/auth.access";

// What an Article is about, for example Care or Sizing. Unrelated to the Categories of Pieces.
// The nested docs plugin adds its `parent` and `breadcrumbs` fields.
export const ArticleCategories: CollectionConfig = {
  slug: "article-categories",
  admin: {
    group: "Marketing",
    useAsTitle: "name",
    defaultColumns: ["name", "parent", "slug"],
  },
  access: {
    read: anyone,
    create: isStaff,
    update: isStaff,
    delete: isAdmin,
  },
  versions: false,
  fields: [
    { name: "name", type: "text", required: true },
    { name: "slug", type: "slug", useAsSlug: "name" },
  ],
};
