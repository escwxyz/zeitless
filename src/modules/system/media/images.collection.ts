import type { CollectionConfig } from "payload";

import { isStaff } from "@/modules/system/auth/auth.access";

import { IMAGE_MIME_TYPES } from "./image-types";
import { optimizeUpload } from "./images.hook";

export const Images: CollectionConfig = {
  slug: "images",
  access: {
    read: () => true,
    create: isStaff,
    update: isStaff,
    delete: isStaff,
  },
  versions: false,
  hooks: { beforeOperation: [optimizeUpload] },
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
    mimeTypes: IMAGE_MIME_TYPES,
  },
};
