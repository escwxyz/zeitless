import type { CollectionConfig } from "payload";

import { isStaff, nobody } from "@/modules/system/auth/auth.access";

import { removeContact } from "./subscribers.hook";

const dateAndTime = { date: { pickerAppearance: "dayAndTime" } } as const;

// An email address signed up for the shop's news. Only a confirmed one is a Subscriber, and
// `confirmedAt` is the proof of consent. Resend holds the list that is sent to, including who
// unsubscribed since.
export const Subscribers: CollectionConfig = {
  slug: "subscribers",
  admin: {
    group: "Marketing",
    useAsTitle: "email",
    defaultColumns: ["email", "requestedAt", "confirmedAt", "syncedAt"],
    description:
      "Who confirmed they want the shop's news. Resend keeps track of who unsubscribed.",
  },
  access: {
    read: isStaff,
    create: nobody,
    update: nobody,
    // Deleting one is how Staff honour an erasure request. It also leaves Resend.
    delete: isStaff,
  },
  hooks: {
    beforeDelete: [removeContact],
  },
  versions: false,
  fields: [
    { name: "email", type: "email", required: true, unique: true },
    {
      name: "requestedAt",
      type: "date",
      required: true,
      admin: dateAndTime,
    },
    { name: "confirmedAt", type: "date", index: true, admin: dateAndTime },
    {
      name: "syncedAt",
      type: "date",
      admin: {
        ...dateAndTime,
        description: "When Resend was told of the last confirmation.",
      },
    },
    // A scheduled run waits a while before trying one again
    { name: "syncAttemptedAt", type: "date", admin: { hidden: true } },
    {
      name: "tokenHash",
      type: "text",
      index: true,
      hidden: true,
    },
  ],
};
