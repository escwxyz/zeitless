import type { CollectionConfig } from "payload";

import { nobody } from "@/modules/system/auth/auth.access";

/**
 * What the index of meanings holds of each document, as Vectorize can't be asked. It tells which
 * documents changed, and which passages to remove. Only the index's Queue consumer writes it.
 */
export const IndexedDocuments: CollectionConfig = {
  slug: "indexed-documents",
  admin: { hidden: true },
  access: {
    read: nobody,
    create: nobody,
    update: nobody,
    delete: nobody,
  },
  versions: false,
  authorship: false,
  lockDocuments: false,
  fields: [
    {
      // The document's collection and ID
      name: "id",
      type: "text",
      required: true,
    },
    /** Of the texts in the index. Empty while they are being replaced. */
    { name: "fingerprint", type: "text" },
    /** How many passages the index may hold. */
    { name: "passages", type: "number", required: true },
  ],
};
