import type { CollectionConfig } from "payload";

import { isStaff, nobody } from "@/modules/system/auth/auth.access";

import { CONVERSATION_STATUSES } from "./conversation.schema";
import { conversationEndpoints } from "./conversations.endpoint";

/**
 * What the inbox lists: a summary of each Conversation, without its messages. The Conversation's
 * Durable Object writes it (ADR 0011), and Staff work with it in the inbox, not here.
 */
export const Conversations: CollectionConfig = {
  slug: "conversations",
  admin: { hidden: true },
  endpoints: conversationEndpoints,
  access: {
    read: isStaff,
    create: nobody,
    update: nobody,
    delete: nobody,
  },
  versions: false,
  authorship: false,
  lockDocuments: false,
  fields: [
    {
      // The Durable Object has the same one
      name: "id",
      type: "text",
      required: true,
      admin: { hidden: true },
    },
    {
      name: "tokenHash",
      type: "text",
      required: true,
      unique: true,
      access: { read: () => false },
    },
    {
      name: "status",
      type: "select",
      required: true,
      index: true,
      options: [...CONVERSATION_STATUSES],
    },
    {
      name: "account",
      type: "relationship",
      relationTo: "customers",
      index: true,
    },
    { name: "email", type: "email" },
    { name: "staff", type: "relationship", relationTo: "users" },
    { name: "waitingSince", type: "date" },
    { name: "late", type: "checkbox", defaultValue: false, required: true },
    { name: "lastMessageAt", type: "date", required: true, index: true },
  ],
};
