import { ChatTextIcon } from "@phosphor-icons/react";
import { getRouteApi, lazyRouteComponent } from "@tanstack/react-router";
import { useAtom } from "jotai";
import { Suspense, useEffect, useState } from "react";

import { chatOpenAtom, conversationAtom } from "@/atoms/ui";
import { useDeferred } from "@/hooks/use-deferred";

import { resumeChat } from "./conversation.function";

const layout = getRouteApi("/_frontend");

// Unlike React's `lazy`, this reloads the page when a deploy has replaced the file
const ChatPanel = lazyRouteComponent(
  async () => await import("./chat-panel.component"),
  "ChatPanel"
);

/** The Conversation of whoever is here now, which changes when they sign in or out. */
function useHeldConversation(mayHaveOne: boolean) {
  const [conversation, setConversation] = useAtom(conversationAtom);

  useEffect(() => {
    let current = true;

    async function resume() {
      try {
        if ((await resumeChat()) && current) {
          setConversation(Date.now());
        }
      } catch (error) {
        console.error("Could not look for a Conversation", error);
      }
    }

    if (mayHaveOne) {
      void resume();
    }

    return () => {
      current = false;
      setConversation(null);
    };
  }, [mayHaveOne, setConversation]);

  return [conversation, setConversation] as const;
}

function VisitorChat({
  enabled,
  mayHaveOne,
}: {
  enabled: boolean;
  mayHaveOne: boolean;
}) {
  const [open, setOpen] = useAtom(chatOpenAtom);
  const [conversation, setConversation] = useHeldConversation(mayHaveOne);
  const [unseen, setUnseen] = useState(0);

  // A Conversation stays connected while the panel is closed, to count what is unseen
  const ready = useDeferred(ChatPanel, open || conversation !== null);

  if (!enabled && conversation === null) {
    return null;
  }

  return (
    <>
      <button
        aria-label={
          unseen === 0
            ? "Chat with us"
            : `Chat with us, ${unseen} new ${unseen === 1 ? "message" : "messages"}`
        }
        className="chat-button border-hairline-strong bg-surface-elevated text-ink hover:border-ink fixed z-30 inline-flex size-12 cursor-pointer items-center justify-center border transition-colors"
        onClick={() => {
          setOpen(true);
        }}
        type="button"
      >
        <ChatTextIcon aria-hidden="true" className="size-5" />
        {unseen === 0 ? null : (
          <span
            aria-hidden="true"
            className="bg-accent text-surface-elevated meta-mono absolute -top-2 -right-2 inline-flex h-5 min-w-5 items-center justify-center px-1"
          >
            {unseen}
          </span>
        )}
      </button>

      {ready ? (
        <Suspense>
          <ChatPanel
            conversation={conversation}
            onConversation={setConversation}
            onUnseen={setUnseen}
          />
        </Suspense>
      ) : null}
    </>
  );
}

/** The chat on every storefront page: a button, and the panel it opens. */
export function Chat() {
  const { chat } = layout.useLoaderData();
  const { currentUser } = layout.useRouteContext();

  return (
    <VisitorChat
      enabled={chat.enabled}
      key={currentUser?.id ?? "visitor"}
      mayHaveOne={chat.held || currentUser !== null}
    />
  );
}
