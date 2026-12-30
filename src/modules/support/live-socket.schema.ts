import { z } from "zod";

/** A browser sends the first to hear the second, which tells both that the other is there. */
export const PING = "ping";
export const PONG = "pong";

/** Why a WebSocket was closed for good. Any other code means: connect again. */
export const CLOSED = {
  /** There is no such Conversation, or not for whoever asks. */
  gone: 4404,
  /** The browser sent something it shouldn't. */
  refused: 1008,
} as const;

/** The WebSocket stands for who was signed in when it opened, so it has to be opened again. */
export const CHECK_AGAIN = 4000;

/**
 * Comes just before the shop closes a WebSocket. A Durable Object's close only gets through once
 * it falls asleep, about ten seconds later, so the browser goes by this and hangs up itself.
 */
export const goodbye = z.object({
  type: z.literal("goodbye"),
  code: z.number(),
});

export type Goodbye = z.infer<typeof goodbye>;
