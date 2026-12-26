import type { CollectionConfig } from "payload";

import { isStaff, nobody } from "@/modules/system/auth/auth.access";

// An explicit opt-in by an email address to be emailed when one Drop is released. The
// storefront creates them through the commerce module, which records the moment of consent.
export const DropReminders: CollectionConfig = {
  slug: "drop-reminders",
  admin: {
    group: "Marketing",
    useAsTitle: "email",
    defaultColumns: ["email", "drop", "consentedAt", "sentAt"],
  },
  access: {
    read: isStaff,
    create: nobody,
    update: nobody,
    // Deleting one is how Staff honour an unsubscribe or erasure request
    delete: isStaff,
  },
  indexes: [
    { fields: ["email", "drop"], unique: true },
    { fields: ["sentAt", "claimedAt"] },
  ],
  versions: false,
  fields: [
    { name: "email", type: "email", required: true, index: true },
    {
      name: "drop",
      type: "relationship",
      relationTo: "drops",
      required: true,
      index: true,
    },
    {
      name: "consentedAt",
      type: "date",
      required: true,
      admin: { date: { pickerAppearance: "dayAndTime" } },
    },
    // A scheduled run owns this reminder briefly while it hands it to the Queue.
    { name: "claimedAt", type: "date", admin: { hidden: true } },
    {
      name: "sentAt",
      type: "date",
      admin: { date: { pickerAppearance: "dayAndTime" } },
    },
  ],
};
