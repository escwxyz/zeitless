import { z } from "zod";

import {
  CONVERSATION_STATUSES,
  staffMember,
} from "@/modules/support/conversations/conversation.schema";

/** One line of the inbox's list. */
export const inboxEntry = z.object({
  id: z.string(),
  status: z.enum(CONVERSATION_STATUSES),
  /** An Account's name or email address, or the address a visitor typed. */
  visitor: z.string().nullable(),
  staff: staffMember.nullable(),
  waitingSince: z.number().nullable(),
  late: z.boolean(),
  lastMessageAt: z.number(),
});

export type InboxEntry = z.infer<typeof inboxEntry>;

/** What Staff should look up from other work for. */
export const inboxAlert = z.object({
  reason: z.enum(["request", "message", "late"]),
  conversationId: z.string(),
  /** Whose Conversation it is. Everyone hears about one that nobody took over. */
  staffId: z.string().nullable(),
});

export type InboxAlert = z.infer<typeof inboxAlert>;

/** What the inbox receives over its WebSocket. */
export const inboxFrame = z.discriminatedUnion("type", [
  z.object({ type: z.literal("list"), entries: z.array(inboxEntry) }),
  z.object({ type: z.literal("alert"), alert: inboxAlert }),
]);

export type InboxFrame = z.infer<typeof inboxFrame>;
