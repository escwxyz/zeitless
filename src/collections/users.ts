import type { CollectionConfig } from "payload";

import {
  isAdmin,
  isAdminField,
  isAdminOrSelf,
  nobody,
} from "@/lib/auth/access";
import { hasRole, ROLES, STAFF_ROLES } from "@/lib/auth/roles";
import { getAuth } from "@/lib/auth/server";
import { betterAuthStrategy } from "@/lib/auth/strategy";

// Better Auth's `user` model. Its columns (name, email, email_verified, image, role) are read
// and written by Better Auth directly, so keep the field names in step with `lib/auth/server.ts`.
export const Users: CollectionConfig = {
  slug: "users",
  admin: {
    useAsTitle: "email",
    defaultColumns: ["email", "name", "role", "createdAt"],
  },
  access: {
    // Customers have accounts but no admin panel
    admin: ({ req }) => hasRole(req.user, ...STAFF_ROLES),
    // Accounts are created by signing up through Better Auth, which also stores the password
    create: nobody,
    read: isAdminOrSelf,
    update: isAdminOrSelf,
    delete: isAdmin,
  },
  auth: {
    disableLocalStrategy: true,
    strategies: [betterAuthStrategy],
  },
  hooks: {
    afterLogout: [
      // The admin panel's logout calls Payload's endpoint, so revoke the Better Auth session too
      async ({ req }) => {
        await getAuth().api.signOut({ headers: req.headers });
      },
    ],
    beforeDelete: [
      async ({ id, req }) => {
        await Promise.all(
          (["sessions", "accounts"] as const).map(async (collection) => {
            await req.payload.delete({
              collection,
              where: { user: { equals: id } },
              overrideAccess: true,
              req,
            });
          })
        );
      },
    ],
  },
  fields: [
    {
      name: "name",
      type: "text",
      required: true,
    },
    {
      name: "email",
      type: "email",
      required: true,
      unique: true,
      // Changing an email should go through Better Auth's change-email flow
      access: { update: isAdminField },
    },
    {
      name: "emailVerified",
      type: "checkbox",
      defaultValue: false,
      required: true,
      access: { update: isAdminField },
      admin: { position: "sidebar" },
    },
    {
      name: "image",
      type: "text",
    },
    {
      name: "role",
      type: "select",
      options: [...ROLES],
      defaultValue: "customer",
      required: true,
      access: { update: isAdminField },
      admin: { position: "sidebar" },
    },
  ],
  versions: false,
};
