import type { CollectionConfig } from "payload";

import { isStaff, nobody } from "@/modules/system/auth/auth.access";

// That a Drop is, or will be, announced to every Subscriber: at most one per Drop. Kept apart from
// the Drop, so saving the Drop's form can't overwrite that it was sent. Staff manage it on the Drop.
export const DropAnnouncements: CollectionConfig = {
  slug: "drop-announcements",
  admin: { hidden: true },
  access: {
    read: isStaff,
    create: nobody,
    update: nobody,
    delete: nobody,
  },
  versions: false,
  fields: [
    // Not required, so an unreleased Drop can still be deleted
    {
      name: "drop",
      type: "relationship",
      relationTo: "drops",
      unique: true,
    },
    { name: "sendAt", type: "date", required: true },
    // The release time Staff approved. Once the Drop's differs, this isn't sent.
    { name: "releaseAt", type: "date", required: true },
    // Set just before sending. Without a `broadcastId` since, nobody knows whether it was sent.
    { name: "claimedAt", type: "date" },
    { name: "broadcastId", type: "text" },
  ],
};
