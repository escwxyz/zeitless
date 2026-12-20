import type { CollectionConfig } from "payload";

import { nobody } from "@/lib/auth/access";

// Better Auth's `verification` model (email verification and password reset tokens). Written
// only by Better Auth and never exposed through Payload.
export const Verifications: CollectionConfig = {
  slug: "verifications",
  admin: {
    hidden: true,
  },
  access: {
    create: nobody,
    read: nobody,
    update: nobody,
    delete: nobody,
  },
  authorship: false,
  fields: [
    {
      name: "identifier",
      type: "text",
      required: true,
      index: true,
    },
    {
      name: "value",
      type: "text",
      required: true,
    },
    {
      name: "expiresAt",
      type: "date",
      required: true,
    },
  ],
  versions: false,
};
