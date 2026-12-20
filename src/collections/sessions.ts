import type { CollectionConfig } from "payload";

import { hiddenField, isAdmin, nobody } from "@/lib/auth/access";
import { hasRole } from "@/lib/auth/roles";

// Better Auth's `session` model, written only by Better Auth. Admins can list sessions and
// delete one to sign that device out.
export const Sessions: CollectionConfig = {
  slug: "sessions",
  admin: {
    group: "Auth",
    defaultColumns: ["user", "userAgent", "ipAddress", "expiresAt"],
    hidden: ({ user }) => !hasRole(user, "admin"),
  },
  access: {
    create: nobody,
    read: isAdmin,
    update: nobody,
    delete: isAdmin,
  },
  authorship: false,
  fields: [
    {
      name: "user",
      type: "relationship",
      relationTo: "users",
      required: true,
      index: true,
    },
    {
      name: "token",
      type: "text",
      required: true,
      unique: true,
      access: { read: hiddenField },
    },
    {
      name: "expiresAt",
      type: "date",
      required: true,
      admin: { date: { pickerAppearance: "dayAndTime" } },
    },
    {
      name: "ipAddress",
      type: "text",
    },
    {
      name: "userAgent",
      type: "text",
    },
  ],
  versions: false,
};
