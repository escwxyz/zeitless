import type { GlobalConfig } from "payload";

import { MAX_GUIDANCE_LENGTH } from "@/modules/support/assistant/assistant-limits";
import { isAdmin, isStaff } from "@/modules/system/auth/auth.access";

/** Whether visitors can chat with the shop, who answers them and who hears about it. */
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
          "Gets an email when a visitor asks for a person while no Staff are signed in here, or when nobody took over within 5 minutes.",
      },
    },
    {
      name: "greeting",
      type: "text",
      maxLength: 120,
      admin: {
        description:
          "What the chat says before the first message. Empty, it asks “How can we help?”",
      },
    },
    {
      name: "assistant",
      label: "Let the Assistant answer",
      type: "checkbox",
      defaultValue: false,
      required: true,
      admin: {
        description:
          "While this is off, every message goes to Staff. It takes effect with the next message.",
      },
    },
    {
      name: "guidance",
      label: "Guidance for the Assistant",
      type: "textarea",
      maxLength: MAX_GUIDANCE_LENGTH,
      admin: {
        description:
          "What it should pay attention to, such as a sale or a holiday. Facts visitors ask for belong in the FAQs. Don't write anything a visitor may not learn.",
      },
    },
  ],
};
