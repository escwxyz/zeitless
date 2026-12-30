import { z } from "zod";

/** The longest message a visitor can send, which bounds what one costs to answer. */
export const MAX_MESSAGE_LENGTH = 1000;

/** What a visitor's browser sends over the WebSocket. */
export const visitorFrame = z.object({
  type: z.literal("message"),
  /** The run `useChat` started for this message and waits to see finished. */
  runId: z.string().min(1).max(100),
  message: z.object({
    id: z.string().min(1).max(100),
    text: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
  }),
});

export type VisitorFrame = z.infer<typeof visitorFrame>;

/** One message, as the Conversation stores it. */
export const storedMessage = z.object({
  id: z.string(),
  author: z.enum(["visitor", "assistant", "staff"]),
  /** Who wrote it, when that is a member of Staff. */
  name: z.string().nullable(),
  text: z.string(),
});

export type StoredMessage = z.infer<typeof storedMessage>;
