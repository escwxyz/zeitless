import type { StreamChunk } from "@tanstack/ai";
import type { SubscribeConnectionAdapter } from "@tanstack/ai-react";
import { EventType, restoreInboundChunk } from "@tanstack/ai/client";
import { z } from "zod";

import { liveSocket } from "@/modules/support/live-socket";

import { visitorPlace } from "./conversation.schema";
import type {
  VisitorAction,
  VisitorFrame,
  VisitorMessage,
} from "./conversation.schema";

const anyEvent = z.looseObject({ type: z.enum(EventType) });

/** An event of the chat protocol. The shop itself sends them, so only the kind is checked. */
const chatEvent = z.custom<StreamChunk>(
  (value) => anyEvent.safeParse(value).success
);

type Messages = Parameters<SubscribeConnectionAdapter["send"]>[0];

/** The visitor's newest message. The shop already has the ones before it. */
function newestMessage(messages: Messages): VisitorMessage {
  const message = messages.at(-1);

  if (message === undefined || !("parts" in message)) {
    throw new Error("There is no message to send.");
  }

  const text = message.parts
    .flatMap((part) => (part.type === "text" ? [part.content] : []))
    .join("");

  return { id: message.id, text };
}

export interface ConversationConnectionOptions<View> {
  open: () => WebSocket;
  /** What `useChat` has no place for: who answers, and what the visitor can do. */
  view: z.ZodType<View>;
  onView: (view: View) => void;
  onConnected?: (isConnected: boolean) => void;
  /** The Conversation was deleted, or this browser signed out of it. */
  onGone?: () => void;
}

/**
 * Connects `useChat` to a Conversation over one WebSocket. TanStack AI's own `webSocket()` only
 * hears answers to what it sent. This also hears what Staff write, whenever they do, so use it
 * with `live: true`. A message sent without a connection goes out with the next one. Send each with
 * the visitor's place as its `body`.
 */
export function conversationConnection<View>({
  open,
  view,
  onView,
  onConnected,
  onGone,
}: ConversationConnectionOptions<View>) {
  const viewFrame = z.object({ type: z.literal("view"), view });

  /** Sent, but not known to have arrived. The shop knows them by ID, so sending twice is safe. */
  const pending = new Map<string, string>();
  let socket: ReturnType<typeof liveSocket> | undefined;

  function settle(event: StreamChunk) {
    if (
      (event.type === EventType.RUN_FINISHED ||
        event.type === EventType.RUN_ERROR) &&
      event.runId !== undefined
    ) {
      pending.delete(event.runId);
    }
  }

  const connection: SubscribeConnectionAdapter = {
    subscribe(signal) {
      const over = new AbortController();

      const events = new ReadableStream<StreamChunk>({
        start(controller) {
          const end = () => {
            over.abort();
            controller.close();
          };

          signal?.addEventListener("abort", end, { signal: over.signal });

          socket = liveSocket({
            open,
            signal: over.signal,
            onOpen() {
              onConnected?.(true);

              for (const frame of pending.values()) {
                socket?.send(frame);
              }
            },
            onLost() {
              onConnected?.(false);
            },
            onGone() {
              end();
              onGone?.();
            },
            onMessage(data) {
              const received: unknown = JSON.parse(data);
              const changed = viewFrame.safeParse(received);

              if (changed.success) {
                onView(changed.data.view);
              } else {
                const event = restoreInboundChunk(chatEvent.parse(received));
                settle(event);
                controller.enqueue(event);
              }
            },
          });
        },
        cancel() {
          over.abort();
        },
      });

      const reader = events.getReader();

      return {
        [Symbol.asyncIterator]: () => ({
          next: async () => await reader.read(),
          return: async () => {
            await reader.cancel();

            return { done: true, value: undefined };
          },
        }),
      };
    },

    async send(messages, place, _signal, { runId }) {
      const frame = JSON.stringify({
        type: "message",
        runId,
        message: newestMessage(messages),
        place: visitorPlace.parse(place),
      } satisfies VisitorFrame);

      pending.set(runId, frame);
      socket?.send(frame);

      await Promise.resolve();
    },
  };

  return {
    connection,

    /** Does anything but write. It is lost without a connection, so ask for it again then. */
    act: (action: VisitorAction): boolean =>
      socket?.send(JSON.stringify(action)) ?? false,
  };
}
