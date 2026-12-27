import type { GlobalConfig } from "payload";

import { anyone, isAdmin } from "@/modules/system/auth/auth.access";

import { DEFAULT_SITE } from "./site-defaults";

// What the shop is called and how it introduces itself, on the storefront and in emails.
export const SiteSettings: GlobalConfig = {
  slug: "site-settings",
  label: "Site",
  admin: { group: "Settings" },
  access: { read: anyone, update: isAdmin },
  versions: false,
  fields: [
    {
      name: "name",
      type: "text",
      required: true,
      defaultValue: DEFAULT_SITE.name,
      admin: {
        description: "Shown in the header, page titles and emails.",
      },
    },
    {
      name: "tagline",
      type: "text",
      required: true,
      defaultValue: DEFAULT_SITE.tagline,
      admin: { description: "Follows the name in the home page's title." },
    },
    {
      name: "description",
      type: "textarea",
      required: true,
      maxLength: 200,
      defaultValue: DEFAULT_SITE.description,
      admin: {
        description:
          "One or two sentences about the shop for search engines and shared links.",
      },
    },
    {
      name: "footerText",
      type: "textarea",
      required: true,
      defaultValue: DEFAULT_SITE.footerText,
      admin: { description: "Shown under the name in the footer." },
    },
    {
      name: "contactEmail",
      type: "email",
      admin: {
        description:
          "Where Customers can write to. Shown in the footer once it is set.",
      },
    },
  ],
};
