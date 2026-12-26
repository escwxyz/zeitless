import type { CollectionConfig } from "payload";

import { anyone, isAdmin, isStaff } from "@/modules/system/auth/auth.access";

import { BASE_CURRENCY, OTHER_CURRENCIES } from "./currencies";

// A fixed ratio from the Base Currency to another currency, maintained by Staff. A currency
// without an Exchange Rate is not offered to Customers. Changing a rate never alters an Order.
export const ExchangeRates: CollectionConfig = {
  slug: "exchange-rates",
  admin: {
    group: "Settings",
    useAsTitle: "currency",
    defaultColumns: ["currency", "rate", "updatedAt"],
  },
  access: {
    read: anyone,
    create: isStaff,
    update: isStaff,
    delete: isAdmin,
  },
  versions: false,
  fields: [
    {
      name: "currency",
      type: "select",
      required: true,
      unique: true,
      options: [...OTHER_CURRENCIES],
    },
    {
      name: "rate",
      type: "number",
      required: true,
      admin: {
        description: `How much of this currency 1 ${BASE_CURRENCY} buys, for example 1.08.`,
      },
      validate: (value: number | null | undefined) =>
        value !== null && value !== undefined && value > 0
          ? true
          : "Enter a rate above 0.",
    },
  ],
};
