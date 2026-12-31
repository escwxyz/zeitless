import type { CollectionConfig } from "payload";

import { anyone, isStaff } from "@/modules/system/auth/auth.access";

// A question visitors ask and its answer, for what no other page of the shop says.
export const Faqs: CollectionConfig = {
  slug: "faqs",
  labels: { singular: "FAQ", plural: "FAQs" },
  admin: {
    group: "Support",
    useAsTitle: "question",
    defaultColumns: ["question", "updatedAt"],
    listSearchableFields: ["question", "answer"],
    description:
      "What the Assistant answers from, besides the shop's own pages. Anyone may be told what you write here.",
  },
  access: {
    read: anyone,
    create: isStaff,
    update: isStaff,
    delete: isStaff,
  },
  versions: false,
  fields: [
    {
      name: "question",
      type: "text",
      required: true,
      maxLength: 200,
      admin: { description: "As a visitor would ask it." },
    },
    {
      name: "answer",
      type: "textarea",
      required: true,
      maxLength: 1500,
      admin: {
        rows: 8,
        description:
          "Leave out anything about a single visitor or Order. Prices, Shipping Rates and what is for sale are always looked up, so they don't belong here either.",
      },
    },
  ],
};
