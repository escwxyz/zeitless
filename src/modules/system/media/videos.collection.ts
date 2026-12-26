import type { CollectionConfig } from "payload";

import { isStaff } from "@/modules/system/auth/auth.access";

export const Videos: CollectionConfig = {
  slug: "videos",
  access: {
    read: () => true,
    create: isStaff,
    update: isStaff,
    delete: isStaff,
  },
  versions: false,
  fields: [
    {
      name: "caption",
      type: "text",
      required: true,
    },
  ],
  upload: {
    crop: false,
    focalPoint: false,
    mimeTypes: ["video/mp4", "video/webm"],
  },
};
