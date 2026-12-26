import type { CollectionConfig } from "payload";

import { isAdmin, isAdminField, isAdminOrSelf } from "./auth.access";
import { ROLES } from "./roles";
import { firstUserIsAdmin, inviteUser } from "./users.hook";
import { staffPasswordEmail } from "./users.server";

/**
 * Staff, who sign in to the admin panel with Payload's own login. While there are none, `/admin`
 * offers to create the first. After that only an admin creates them, and each gets an invitation.
 * Customers are in `customers`, so nothing on the storefront can create Staff.
 */
export const Users: CollectionConfig = {
  slug: "users",
  admin: {
    useAsTitle: "email",
    defaultColumns: ["email", "name", "role", "createdAt"],
  },
  access: {
    create: isAdmin,
    read: isAdminOrSelf,
    update: isAdminOrSelf,
    delete: isAdmin,
    unlock: isAdmin,
  },
  auth: {
    forgotPassword: {
      generateEmailHTML: async (args) => {
        const { html } = await staffPasswordEmail(args);

        return html;
      },
      generateEmailSubject: async (args) => {
        const { subject } = await staffPasswordEmail(args);

        return subject;
      },
    },
  },
  hooks: {
    afterChange: [inviteUser],
  },
  fields: [
    {
      name: "name",
      type: "text",
      required: true,
    },
    {
      name: "role",
      type: "select",
      options: [...ROLES],
      defaultValue: "editor",
      required: true,
      access: { update: isAdminField },
      hooks: { beforeValidate: [firstUserIsAdmin] },
      admin: { position: "sidebar" },
    },
  ],
  versions: false,
};
