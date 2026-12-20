import type { CollectionConfig, Field } from "payload";

import { hiddenField, isAdmin, nobody } from "@/lib/auth/access";
import { hasRole } from "@/lib/auth/roles";

// Tokens and the password hash: stored for Better Auth, never read through Payload
const secret = {
  access: { read: hiddenField },
  admin: { hidden: true },
} satisfies Partial<Field>;

// Better Auth's `account` model: one row per sign-in method (the email/password credential or
// an OAuth provider). Written only by Better Auth; secrets are never returned by Payload.
export const Accounts: CollectionConfig = {
  slug: "accounts",
  admin: {
    group: "Auth",
    defaultColumns: ["user", "providerId", "createdAt"],
    hidden: ({ user }) => !hasRole(user, "admin"),
  },
  access: {
    create: nobody,
    read: isAdmin,
    update: nobody,
    delete: nobody,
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
      name: "accountId",
      type: "text",
      required: true,
    },
    {
      name: "providerId",
      type: "text",
      required: true,
    },
    {
      name: "scope",
      type: "text",
    },
    { name: "password", type: "text", ...secret },
    { name: "accessToken", type: "text", ...secret },
    { name: "refreshToken", type: "text", ...secret },
    { name: "idToken", type: "text", ...secret },
    { name: "accessTokenExpiresAt", type: "date", ...secret },
    { name: "refreshTokenExpiresAt", type: "date", ...secret },
  ],
  versions: false,
};
