import { XIcon } from "@phosphor-icons/react";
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
import { lazy, Suspense } from "react";

import { chatOpenAtom } from "@/atoms/ui";

import { MESSAGE_FIELD_ID } from "./message-form.component";
import { NewChat } from "./new-chat.component";

const layout = getRouteApi("/_frontend");

// Most visitors never chat, so they don't load what it takes
const LiveChat = lazy(async () => {
  const { LiveChat: component } = await import("./live-chat.component");

  return { default: component };
});

/** The chat's drawer: a first message, or the Conversation this browser holds. */
export function ChatPanel({
  conversation,
  onConversation,
  onUnseen,
}: {
  conversation: number | null;
  onConversation: (conversation: number | null) => void;
  onUnseen: (count: number) => void;
}) {
  const { site } = layout.useLoaderData();
  const [open, setOpen] = useAtom(chatOpenAtom);

  return (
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
              onConversation(Date.now());
            }}
          />
        ) : (
          <Suspense fallback={<div className="flex-1" />}>
            <LiveChat
              isOpen={open}
              key={conversation}
              onGone={() => {
                onConversation(null);
                onUnseen(0);
              }}
              onUnseen={onUnseen}
            />
          </Suspense>
        )}
      </DrawerContent>
    </Drawer>
  );
}
