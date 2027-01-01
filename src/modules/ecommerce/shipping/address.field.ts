import type { GroupField } from "payload";

import { COUNTRY_OPTIONS } from "./countries";

/** An address that may be left empty. `storedAddress` reads it back. */
export function optionalAddressField(
  field: Pick<GroupField, "access" | "admin"> & { name: string }
): GroupField {
  return {
    ...field,
    type: "group",
    fields: [
      { name: "name", type: "text" },
      { name: "line1", type: "text" },
      { name: "line2", type: "text" },
      {
        type: "row",
        fields: [
          { name: "postalCode", type: "text" },
          { name: "city", type: "text" },
          { name: "region", type: "text" },
        ],
      },
      { name: "country", type: "select", options: COUNTRY_OPTIONS },
    ],
  };
}
