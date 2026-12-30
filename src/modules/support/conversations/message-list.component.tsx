import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaScrollToEnd,
  ScrollAreaViewport,
} from "@ui-sdk/react/scroll-area";

import { cn } from "@/lib/utils";

import type { ShownMessage } from "./use-conversation";

const time = new Intl.DateTimeFormat("en-GB", { timeStyle: "short" });

/** Who wrote a message, for those that aren't the visitor's own. */
const writer = ({ metadata: { author }, name }: ShownMessage) =>
  author === "staff" ? (name ?? "Staff") : "Assistant";

function Message({ message }: { message: ShownMessage }) {
  const { author, at, interrupted } = message.metadata;
  const isOwn = author === "visitor";

  if (author === "notice") {
    return (
      <li className="meta-mono text-ink-muted py-1 text-center">
        {message.text}
      </li>
    );
  }

  return (
    <li
      className={cn(
        "flex max-w-[85%] flex-col gap-1.5",
        isOwn ? "items-end self-end" : "items-start self-start"
      )}
    >
      <p className="text-ink-muted flex items-baseline gap-2 text-xs">
        <span className={cn(isOwn ? "sr-only" : "text-ink font-medium")}>
          {isOwn ? "You" : writer(message)}
        </span>
        {at === undefined ? null : (
          <time dateTime={new Date(at).toISOString()}>{time.format(at)}</time>
        )}
      </p>
      <p
        className={cn(
          "text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap",
          isOwn
            ? "bg-surface-subtle px-3.5 py-2.5"
            : "border-hairline-strong border-l pl-3.5"
        )}
      >
        {message.text}
      </p>
      {interrupted === true ? (
        <p className="text-ink-muted text-xs">Interrupted</p>
      ) : null}
    </li>
  );
}

/** Everything said so far, which stays at the newest message unless the visitor scrolls up. */
export function MessageList({ messages }: { messages: ShownMessage[] }) {
  return (
    <ScrollArea className="relative min-h-0 flex-1" stickToEnd>
      <ScrollAreaViewport
        aria-label="Messages"
        className="size-full overscroll-contain"
        render={<section />}
      >
        <ScrollAreaContent>
          <ol
            aria-live="polite"
            className="flex flex-col gap-5 px-5 py-6 sm:px-6"
          >
            {messages.map((message) => (
              <Message key={message.id} message={message} />
            ))}
          </ol>
        </ScrollAreaContent>
      </ScrollAreaViewport>
      <ScrollAreaScrollToEnd className="border-hairline-strong bg-surface-elevated text-ink hover:border-ink absolute bottom-3 left-1/2 min-h-11 -translate-x-1/2 cursor-pointer border px-4 text-sm transition-colors not-data-visible:hidden">
        Newest messages
      </ScrollAreaScrollToEnd>
    </ScrollArea>
  );
}
