import { ArrowUpIcon } from "@phosphor-icons/react";
import { Textarea } from "@ui-sdk/react/textarea";
import { useState } from "react";

import { MAX_MESSAGE_LENGTH } from "./conversation.schema";

/** There is one field on a page, in the chat's panel. */
export const MESSAGE_FIELD_ID = "chat-message";

const COUNT_FROM = MAX_MESSAGE_LENGTH - 100;

/** Where a visitor writes. Enter sends, and Shift+Enter starts a new line. */
export function MessageForm({
  onFocus,
  onSend,
  pending = false,
}: {
  onFocus?: () => void;
  /** Resolves to whether the text was taken, which empties the field. */
  onSend: (text: string) => Promise<boolean>;
  pending?: boolean;
}) {
  const [text, setText] = useState("");
  const isEmpty = text.trim() === "";

  async function send() {
    if (!isEmpty && !pending && (await onSend(text.trim()))) {
      setText("");
    }
  }

  return (
    <form
      className="flex flex-col gap-1.5"
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      <div className="border-hairline-strong focus-within:border-ink flex items-end gap-2 border transition-colors">
        <Textarea
          aria-label="Your message"
          autoResize
          className="placeholder:text-ink-muted max-h-40 min-h-12 flex-1 resize-none bg-transparent px-3.5 py-3 text-base leading-6 outline-hidden"
          id={MESSAGE_FIELD_ID}
          maxLength={MAX_MESSAGE_LENGTH}
          onFocus={onFocus}
          onSubmit={() => {
            void send();
          }}
          onValueChange={setText}
          placeholder="Write a message"
          rows={1}
          submitShortcut="enter"
          value={text}
        />
        <button
          aria-label="Send"
          className="bg-ink text-surface-elevated hover:bg-ink-secondary disabled:bg-surface-subtle disabled:text-ink-muted m-1 inline-flex size-10 shrink-0 cursor-pointer items-center justify-center transition-colors disabled:cursor-default"
          disabled={isEmpty || pending}
          type="submit"
        >
          <ArrowUpIcon aria-hidden="true" className="size-4" weight="bold" />
        </button>
      </div>
      {text.length < COUNT_FROM ? null : (
        <p className="meta-mono text-ink-muted text-right">
          {text.length} / {MAX_MESSAGE_LENGTH}
        </p>
      )}
    </form>
  );
}
