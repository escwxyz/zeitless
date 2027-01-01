import { useEffect } from "react";

import { SOCKETS } from "@/modules/support/support-sockets";
import { capture } from "@/modules/system/analytics/analytics";

import { ChatStatus } from "./chat-status.component";
import { visitorView } from "./conversation.schema";
import { MessageForm } from "./message-form.component";
import { MessageList } from "./message-list.component";
import { useConversation } from "./use-conversation";
import { useVisitorPlace } from "./use-visitor-place";

/** The Conversation this browser holds. It stays connected while the panel is closed. */
export function LiveChat({
  isOpen,
  onGone,
  onUnseen,
}: {
  isOpen: boolean;
  onGone: () => void;
  onUnseen: (count: number) => void;
}) {
  const { act, error, isGone, isLost, messages, sendMessage, view } =
    useConversation({
      id: "chat",
      path: SOCKETS.visitor,
      view: visitorView,
    });

  const place = useVisitorPlace();
  const newest = messages.at(-1)?.id;
  const unseen = view?.unseen ?? 0;
  const hasUnseen = unseen > 0;

  useEffect(() => {
    onUnseen(unseen);
  }, [onUnseen, unseen]);

  useEffect(() => {
    if (isGone) {
      onGone();
    }
  }, [isGone, onGone]);

  useEffect(() => {
    const look = () => {
      if (isOpen && hasUnseen && newest !== undefined && !document.hidden) {
        act({ type: "seen", messageId: newest });
      }
    };

    look();
    document.addEventListener("visibilitychange", look);

    return () => {
      document.removeEventListener("visibilitychange", look);
    };
  }, [act, hasUnseen, isOpen, newest]);

  return (
    <>
      <MessageList messages={messages} />
      <div className="border-hairline safe-pb-5 flex flex-col gap-4 border-t px-5 pt-4 sm:px-6">
        {view === null ? null : <ChatStatus act={act} view={view} />}
        {error === undefined ? null : (
          <p className="text-accent text-sm" role="alert">
            {error.message}
          </p>
        )}
        {isLost ? (
          <output className="text-ink-secondary text-sm">
            The connection was lost. We send what you write once it is back.
          </output>
        ) : null}
        {view?.asksForEmail === true ? null : (
          <MessageForm
            onSend={async (text) => {
              capture("chat:message_send", {
                conversation_status: view?.status ?? null,
              });
              // Its end is the end of the answer, which the field doesn't wait for
              void sendMessage(text, { body: place() });

              return await Promise.resolve(true);
            }}
          />
        )}
      </div>
    </>
  );
}
