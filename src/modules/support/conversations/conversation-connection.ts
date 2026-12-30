import type { StreamChunk } from "@tanstack/ai";
import type { SubscribeConnectionAdapter } from "@tanstack/ai-react";
import { EventType, restoreInboundChunk } from "@tanstack/ai/client";
import { z } from "zod";

import type { VisitorFrame } from "./conversation.schema";

const anyEvent = z.looseObject({ type: z.enum(EventType) });

/** An event of the chat protocol. The shop itself sends them, so only the kind is checked. */
const chatEvent = z.custom<StreamChunk>(
  (value) => anyEvent.safeParse(value).success
);

type Messages = Parameters<SubscribeConnectionAdapter["send"]>[0];

/** The visitor's newest message. The shop already has the ones before it. */
function newestMessage(messages: Messages): VisitorFrame["message"] {
  const message = messages.at(-1);

  if (message === undefined || !("parts" in message)) {
    throw new Error("There is no message to send.");
  }

  const text = message.parts
    .flatMap((part) => (part.type === "text" ? [part.content] : []))
    .join("");

  return { id: message.id, text };
}

/** Everything a WebSocket receives, in order, until it closes or the signal aborts. */
function received(
  socket: WebSocket,
  signal: AbortSignal | undefined
): ReadableStream<StreamChunk> {
  const listening = new AbortController();

  const stop = () => {
    listening.abort();
    socket.close();
  };

  return new ReadableStream<StreamChunk>({
    start(controller) {
      const end = () => {
        stop();
        controller.close();
      };

      const until = { signal: listening.signal };

      socket.addEventListener(
        "message",
        ({ data }) => {
          controller.enqueue(
            restoreInboundChunk(chatEvent.parse(JSON.parse(String(data))))
          );
        },
        until
      );
      socket.addEventListener("close", end, until);
      signal?.addEventListener("abort", end, until);
    },
    cancel: stop,
  });
}

/**
 * Connects `useChat` to a Conversation over one WebSocket. TanStack AI's own `webSocket()` only
 * hears answers to what it sent. This also hears what Staff write, whenever they do, so use it
 * with `live: true`.
 */
export function conversationConnection(
  open: () => WebSocket
): SubscribeConnectionAdapter {
  let socket: WebSocket | undefined;

  return {
    subscribe(signal) {
      socket = open();
      const reader = received(socket, signal).getReader();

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

    async send(messages, _data, _signal, { runId }) {
      const frame = JSON.stringify({
        type: "message",
        runId,
        message: newestMessage(messages),
      } satisfies VisitorFrame);

      if (socket?.readyState === WebSocket.CONNECTING) {
        const opening = socket;
        opening.addEventListener(
          "open",
          () => {
            opening.send(frame);
          },
          {
            once: true,
          }
        );
      } else if (socket?.readyState === WebSocket.OPEN) {
        socket.send(frame);
      } else {
        throw new Error("The chat is not connected.");
      }

      await Promise.resolve();
    },
  };
}
