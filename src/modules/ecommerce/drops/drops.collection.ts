import type { CollectionConfig } from "payload";

import { writtenByCommerce } from "@/modules/ecommerce/commerce/commerce.field";
import { dropAnnouncementEndpoints } from "@/modules/marketing/drop-announcements/drop-announcements.endpoint";
import { anyone, isStaff } from "@/modules/system/auth/auth.access";

import { deleteUnreleased } from "./drops.access";
import { keepReleaseTime } from "./drops.hook";

// A named batch of Pieces released together at an announced time. The commerce module releases
// it and sets `releasedAt`; after that its release time no longer changes.
export const Drops: CollectionConfig = {
  slug: "drops",
  admin: {
    group: "Catalogue",
    useAsTitle: "name",
    defaultColumns: ["name", "releaseAt", "releasedAt", "dropLimit"],
  },
  access: {
    read: anyone,
    create: isStaff,
    update: isStaff,
    delete: deleteUnreleased,
  },
  endpoints: dropAnnouncementEndpoints,
  versions: false,
  fields: [
    {
      type: "tabs",
      // The SEO plugin adds its tab after this one. Payload only shows fields in the sidebar from
      // outside the tabs.
      tabs: [
        {
          label: "Drop",
          fields: [
            { name: "name", type: "text", required: true },
            { name: "slug", type: "slug", useAsSlug: "name" },
            { name: "description", type: "textarea" },
            {
              name: "announcement",
              type: "ui",
              admin: {
                components: {
                  Field:
                    "/modules/marketing/drop-announcements/drop-announcement.admin#DropAnnouncementField",
                },
              },
            },
            {
              name: "pieces",
              type: "join",
              collection: "pieces",
              on: "drop",
            },
          ],
        },
      ],
    },
    {
      name: "releaseAt",
      type: "date",
      required: true,
      admin: {
        position: "sidebar",
        date: { pickerAppearance: "dayAndTime" },
        description:
          "When every Scheduled Piece in this Drop becomes Available.",
      },
    },
    {
      name: "releasedAt",
      type: "date",
      access: writtenByCommerce,
      admin: {
        position: "sidebar",
        readOnly: true,
        date: { pickerAppearance: "dayAndTime" },
        description: "Set when the Drop is released.",
      },
    },
    {
      name: "dropLimit",
      type: "number",
      min: 1,
      admin: {
        position: "sidebar",
        step: 1,
        description:
          "The most Pieces from this Drop one Customer may buy. Leave empty for no limit.",
      },
    },
  ],
  hooks: {
    beforeChange: [keepReleaseTime],
  },
};
