import { ChatTextIcon, XIcon } from "@phosphor-icons/react";
import { getRouteApi } from "@tanstack/react-router";
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@ui-sdk/react/drawer";
import { useAtom } from "jotai";
import { lazy, Suspense, useEffect, useState } from "react";

import { chatOpenAtom, conversationAtom } from "@/atoms/ui";

import { resumeChat } from "./conversation.function";
import { MESSAGE_FIELD_ID } from "./message-form.component";
import { NewChat } from "./new-chat.component";

const layout = getRouteApi("/_frontend");

// Most visitors never chat, so they don't load what it takes
const LiveChat = lazy(async () => {
  const { LiveChat: component } = await import("./live-chat.component");

  return { default: component };
});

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
  const { site } = layout.useLoaderData();
  const [open, setOpen] = useAtom(chatOpenAtom);
  const [conversation, setConversation] = useHeldConversation(mayHaveOne);
  const [unseen, setUnseen] = useState(0);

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

      <Drawer onOpenChange={setOpen} open={open} side="right">
        <DrawerBackdrop />
        <DrawerContent
          className="flex h-dvh w-full max-w-[440px] flex-col border-l shadow-2xl"
          initialFocus={() =>
            // On a phone, the keyboard would cover what was said
            window.matchMedia("(pointer: coarse)").matches
              ? null
              : document.querySelector<HTMLElement>(`#${MESSAGE_FIELD_ID}`)
          }
          keepMounted
        >
          <div className="border-hairline flex items-center justify-between gap-4 border-b px-5 py-4 sm:px-6">
            <div className="flex flex-col gap-0.5">
              <DrawerTitle className="eyebrow text-ink">Chat</DrawerTitle>
              <DrawerDescription className="text-ink-muted text-xs">
                With {site.name}
              </DrawerDescription>
            </div>
            <DrawerClose
              aria-label="Close chat"
              className="text-ink-secondary hover:text-ink inline-flex size-11 items-center justify-center transition-colors"
            >
              <XIcon aria-hidden="true" className="size-4" />
            </DrawerClose>
          </div>

          {conversation === null ? (
            <NewChat
              onClose={() => {
                setOpen(false);
              }}
              onStarted={() => {
                setConversation(Date.now());
              }}
            />
          ) : (
            <Suspense fallback={<div className="flex-1" />}>
              <LiveChat
                isOpen={open}
                key={conversation}
                onGone={() => {
                  setConversation(null);
                  setUnseen(0);
                }}
                onUnseen={setUnseen}
              />
            </Suspense>
          )}
        </DrawerContent>
      </Drawer>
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
