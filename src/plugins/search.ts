import { searchPlugin } from "@payloadcms/plugin-search";

import { isStaff } from "@/modules/system/auth/auth.access";
import { describeForSearch } from "@/modules/system/search/search.hook";

/**
 * Keeps the `search` collection the storefront's search reads. It also holds Draft Pieces, so only
 * Staff may read it directly: Customers get its results through `searchSite`.
 */
export const configSearchPlugin = () =>
  searchPlugin({
    collections: ["pieces", "brands", "articles"],
    beforeSync: describeForSearch,
    searchOverrides: {
      // Reindexing in the admin needs to update and delete
      access: { read: isStaff, update: isStaff, delete: isStaff },
      fields: ({ defaultFields }) => [
        ...defaultFields,
        {
          name: "keywords",
          type: "textarea",
          admin: {
            readOnly: true,
            description:
              "The words this is found by. Reindex after renaming a Brand, Category or Style.",
          },
        },
      ],
    },
  });
