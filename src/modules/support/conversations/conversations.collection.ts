import type { CollectionConfig } from "payload";

import { isStaff, nobody } from "@/modules/system/auth/auth.access";

import type { ConversationStatus } from "./conversation.schema";
import { conversationEndpoints } from "./conversations.endpoint";

/**
 * The record of all Conversations: a summary of each, which its Durable Object writes (ADR 0011).
 * The messages come from there too. Staff answer in the chat that is on every admin page.
 */
export const Conversations: CollectionConfig = {
  slug: "conversations",
  admin: {
    group: "Support",
    useAsTitle: "email",
    defaultColumns: ["lastMessageAt", "email", "status", "staff"],
    listSearchableFields: ["email"],
    description:
      "Every chat of the last 90 days. To answer one, open it in the chat at the bottom right.",
  },
  defaultSort: "-lastMessageAt",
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
      admin: { hidden: true },
    },
    {
      name: "record",
      type: "ui",
      admin: {
        components: {
          Field:
            "/modules/support/inbox/conversation-record.admin#ConversationRecord",
        },
        disabled: { column: true, filter: true, groupBy: true },
      },
    },
    {
      name: "status",
      type: "select",
      required: true,
      index: true,
      options: [
        { label: "With the Assistant", value: "assistant" },
        { label: "Waiting for Staff", value: "waiting" },
        { label: "With Staff", value: "staff" },
        { label: "Closed", value: "closed" },
      ] satisfies { label: string; value: ConversationStatus }[],
      admin: { position: "sidebar" },
    },
    {
      name: "account",
      type: "relationship",
      relationTo: "customers",
      index: true,
      admin: { position: "sidebar" },
    },
    { name: "email", type: "email", admin: { position: "sidebar" } },
    {
      name: "staff",
      type: "relationship",
      relationTo: "users",
      admin: { position: "sidebar" },
    },
    {
      name: "waitingSince",
      type: "date",
      admin: { position: "sidebar", date: { pickerAppearance: "dayAndTime" } },
    },
    {
      name: "late",
      type: "checkbox",
      defaultValue: false,
      required: true,
      admin: { hidden: true },
    },
    {
      name: "lastMessageAt",
      label: "Last message",
      type: "date",
      required: true,
      index: true,
      admin: { position: "sidebar", date: { pickerAppearance: "dayAndTime" } },
    },
  ],
};
