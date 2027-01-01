import type { CollectionConfig } from "payload";

import { optionalAddressField } from "@/modules/ecommerce/shipping/address.field";

import { isAdmin, isStaff, nobody } from "./auth.access";

/**
 * Customers' Accounts: Better Auth's `user` model, opened by signing in on the storefront. Keep
 * the field names in step with `auth.server.ts`. It isn't a Payload auth collection, so a
 * Customer's session means nothing to Payload: `req.user` is always Staff, also in a browser
 * signed in as both.
 */
export const Customers: CollectionConfig = {
  slug: "customers",
  admin: {
    group: "Sales",
    useAsTitle: "email",
    defaultColumns: ["email", "name", "createdAt"],
  },
  access: {
    create: nobody,
    read: isStaff,
    update: isAdmin,
    delete: isAdmin,
  },
  authorship: false,
  hooks: {
    beforeDelete: [
      async ({ id, req }) => {
        // Without their Account, whoever holds the token could open them
        const { eraseConversations } =
          await import("@/modules/support/conversations/conversation-access.server");

        await eraseConversations(req.payload, String(id));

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
      // Known only when they signed in with Google
      name: "name",
      type: "text",
    },
    {
      name: "email",
      type: "email",
      required: true,
      unique: true,
    },
    {
      name: "emailVerified",
      type: "checkbox",
      defaultValue: false,
      required: true,
      admin: { position: "sidebar" },
    },
    {
      name: "image",
      type: "text",
    },
    // Only the storefront uses these, to fill in the next Checkout. Each Order keeps its own.
    optionalAddressField({ name: "shippingAddress" }),
    optionalAddressField({
      name: "invoiceAddress",
      admin: { description: "Empty when it is the shipping address." },
    }),
  ],
  versions: false,
};
