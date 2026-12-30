import { useChat } from "@tanstack/ai-react";
import { useMemo, useSyncExternalStore } from "react";
import type { z } from "zod";

import { conversationConnection } from "./conversation-connection";
import { messageMetadata } from "./conversation.schema";

const socketUrl = (path: string) =>
  new URL(path, window.location.href.replace(/^http/u, "ws"));

/** One message as people read it. */
export interface ShownMessage {
  id: string;
  text: string;
  metadata: z.infer<typeof messageMetadata>;
  name: string | null;
}

interface Shared<View> {
  view: View | null;
  /** Whether the connection was lost and isn't back yet. */
  isLost: boolean;
  /** Whether the Conversation was deleted, or this browser may no longer see it. */
  isGone: boolean;
}

/** A Conversation's connection, with what comes over it besides messages as a store to read. */
function followConversation<View>(path: string, view: z.ZodType<View>) {
  const listeners = new Set<() => void>();
  let shared: Shared<View> = { view: null, isLost: false, isGone: false };

  const share = (change: Partial<Shared<View>>) => {
    shared = { ...shared, ...change };

    for (const listener of listeners) {
      listener();
    }
  };

  return {
    ...conversationConnection({
      open: () => new WebSocket(socketUrl(path)),
      view,
      onView: (next) => {
        share({ view: next });
      },
      onConnected: (isConnected) => {
        share({ isLost: !isConnected });
      },
      onGone: () => {
        share({ isGone: true });
      },
      page: () => window.location.pathname,
    }),
    subscribe: (listener: () => void) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    read: () => shared,
  };
}

/**
 * Follows a Conversation for as long as the component is on the page. The visitor's chat and the
 * inbox share it, and differ in what they see beside the messages. `view` has to stay the same.
 */
export function useConversation<View>({
  id,
  path,
  view: schema,
}: {
  id: string;
  path: string;
  view: z.ZodType<View>;
}) {
  const { act, connection, read, subscribe } = useMemo(
    () => followConversation(path, schema),
    [path, schema]
  );

  const shared = useSyncExternalStore(subscribe, read, read);

  const { error, messages, sendMessage } = useChat({
    threadId: id,
    connection,
    live: true,
  });

  const shown = messages.flatMap(
    ({ id: messageId, metadata, name, parts, role }): ShownMessage[] => {
      const text = parts
        .map((part) => (part.type === "text" ? part.content : ""))
        .join("");

      const known = messageMetadata.safeParse(metadata ?? {});

      return text === ""
        ? []
        : [
            {
              id: messageId,
              text,
              name: name ?? null,
              metadata: {
                // One just written has nothing but its role until the shop confirms it
                author: role === "user" ? "visitor" : "assistant",
                ...known.data,
              },
            },
          ];
    }
  );

  return { ...shared, act, error, messages: shown, sendMessage };
}
