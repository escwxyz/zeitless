import type { CollectionConfig } from "payload";

import { isStaff } from "@/modules/system/auth/auth.access";

export const Images: CollectionConfig = {
  slug: "images",
  access: {
    read: () => true,
    create: isStaff,
    update: isStaff,
    delete: isStaff,
  },
  versions: false,
  fields: [
    {
      name: "alt",
      type: "text",
      required: true,
    },
  ],
  upload: {
    crop: false,
    focalPoint: false,
    mimeTypes: ["image/webp", "image/jpg", "image/jpeg"],
  },
};
