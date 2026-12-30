import type { GlobalConfig } from "payload";

import { isAdmin, isStaff } from "@/modules/system/auth/auth.access";

/** Whether visitors can chat with the shop, and who hears about it. */
export const ChatSettings: GlobalConfig = {
  slug: "chat-settings",
  label: "Chat",
  admin: { group: "Settings" },
  access: { read: isStaff, update: isAdmin },
  versions: false,
  fields: [
    {
      name: "enabled",
      label: "Let visitors start a chat",
      type: "checkbox",
      defaultValue: false,
      required: true,
      admin: {
        description:
          "While this is off, nobody can start a Conversation. Those already started go on.",
      },
    },
    {
      name: "alertEmail",
      type: "email",
      admin: {
        description:
          "Gets an email when a visitor asks for a person and nobody has the inbox open.",
      },
    },
  ],
};
