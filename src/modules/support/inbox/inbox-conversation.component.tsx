import {
  Button,
  ConfirmationModal,
  toast,
  useDocumentDrawer,
  useModal,
} from "@payloadcms/ui";
import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaViewport,
} from "@ui-sdk/react/scroll-area";
import { Textarea } from "@ui-sdk/react/textarea";
import { useEffect, useState, useTransition } from "react";
import { z } from "zod";

import {
  MAX_REPLY_LENGTH,
  staffView,
} from "@/modules/support/conversations/conversation.schema";
import type {
  StaffMember,
  StaffView,
} from "@/modules/support/conversations/conversation.schema";
import { messageParts } from "@/modules/support/conversations/message-links";
import { useConversation } from "@/modules/support/conversations/use-conversation";
import type { ShownMessage } from "@/modules/support/conversations/use-conversation";
import { SOCKETS } from "@/modules/support/support-sockets";
import type { Faq } from "@/payload-types";

import { VisitorDetails } from "./visitor-details.component";

import styles from "./inbox.module.css";

const failure = z.object({ message: z.string() });

type StaffAction =
  | { path: "take-over"; body: { from: string | null } }
  | { path: "reply"; body: { id: string; text: string } }
  | { path: "hand-back" | "close" | "erase"; body: Record<string, never> };

/** Does something in the Conversation. Shows why if it can't, and resolves to whether it did. */
async function act(id: string, { path, body }: StaffAction): Promise<boolean> {
  let message = "Something went wrong. Try again in a moment.";

  try {
    const response = await fetch(`/api/conversations/${id}/${path}`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (response.ok) {
      return true;
    }

    ({ message } = failure.parse(await response.json()));
  } catch {
    // The request never arrived, or the answer didn't say why it failed
  }

  toast.error(message);

  return false;
}

type FaqDraft = Pick<Faq, "question" | "answer">;

const time = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
});

const WRITERS = {
  visitor: "Visitor",
  assistant: "Assistant",
  staff: "Staff",
  notice: "",
};

/** What the Assistant wrote, with its links as the visitor sees them. */
const AssistantWords = ({ text }: { text: string }) =>
  messageParts(text).map(({ path, text: words }, index) =>
    path === null ? (
      words
    ) : (
      <a
        href={path}
        // Written once and never changed
        key={`${index}-${path}`}
        rel="noreferrer"
        target="_blank"
      >
        {words}
      </a>
    )
  );

function Message({
  message,
  onSaveAsFaq,
}: {
  message: ShownMessage;
  onSaveAsFaq: (message: ShownMessage) => void;
}) {
  const {
    author = "assistant",
    at,
    interrupted,
    lookups = [],
  } = message.metadata;

  return (
    <li className={styles.message} data-author={author}>
      {author === "notice" ? null : (
        <p className={styles.writer}>
          <strong>{message.name ?? WRITERS[author]}</strong>{" "}
          {at === undefined ? null : (
            <time dateTime={new Date(at).toISOString()}>{time.format(at)}</time>
          )}
          {interrupted === true ? " · interrupted" : null}
        </p>
      )}
      <p className={styles.text}>
        {author === "assistant" ? (
          <AssistantWords text={message.text} />
        ) : (
          message.text
        )}
      </p>
      {lookups.length === 0 ? null : (
        <p className={styles.hint}>{lookups.join(" · ")}</p>
      )}
      {author === "staff" ? (
        <Button
          buttonStyle="link"
          margin={false}
          onClick={() => {
            onSaveAsFaq(message);
          }}
          size="medium"
        >
          Save as FAQ
        </Button>
      ) : null}
    </li>
  );
}

/** What this member of Staff can do now, going by who has the Conversation. */
function Actions({
  id,
  staff,
  view,
}: {
  id: string;
  staff: StaffMember;
  view: StaffView;
}) {
  const [pending, startTransition] = useTransition();
  const { openModal } = useModal();
  const modal = `erase-conversation-${id}`;
  const isMine = view.staff?.id === staff.id;

  const run = (action: StaffAction) => () => {
    startTransition(async () => {
      await act(id, action);
    });
  };

  return (
    <div className={styles.actions}>
      {isMine ? (
        <Button
          buttonStyle="secondary"
          disabled={pending}
          margin={false}
          onClick={run({ path: "hand-back", body: {} })}
          size="medium"
        >
          Hand back
        </Button>
      ) : (
        <Button
          disabled={pending}
          margin={false}
          onClick={run({
            path: "take-over",
            body: { from: view.staff?.id ?? null },
          })}
          size="medium"
        >
          {view.staff === null
            ? "Take over"
            : `Take over from ${view.staff.name}`}
        </Button>
      )}
      {view.status === "closed" || (view.staff !== null && !isMine) ? null : (
        <Button
          buttonStyle="secondary"
          disabled={pending}
          margin={false}
          onClick={run({ path: "close", body: {} })}
          size="medium"
        >
          Close
        </Button>
      )}
      <Button
        buttonStyle="secondary"
        disabled={pending}
        margin={false}
        onClick={() => {
          openModal(modal);
        }}
        size="medium"
      >
        Delete
      </Button>
      <ConfirmationModal
        body="The messages are gone for you and for the visitor. This can't be undone."
        confirmingLabel="Deleting…"
        heading="Delete this Conversation?"
        modalSlug={modal}
        onConfirm={async () => {
          await act(id, { path: "erase", body: {} });
        }}
      />
    </div>
  );
}

function ReplyForm({ id, isMine }: { id: string; isMine: boolean }) {
  const [reply, setReply] = useState({ id: crypto.randomUUID(), text: "" });
  const [pending, startTransition] = useTransition();
  const isEmpty = reply.text.trim() === "";

  function send() {
    if (!isMine || isEmpty || pending) {
      return;
    }

    startTransition(async () => {
      // The same ID when tried again, so it can't arrive twice
      if (await act(id, { path: "reply", body: reply })) {
        setReply({ id: crypto.randomUUID(), text: "" });
      }
    });
  }

  return (
    <form
      className={styles.reply}
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <Textarea
        aria-label="Your reply"
        autoResize
        className={styles.field}
        disabled={!isMine}
        maxLength={MAX_REPLY_LENGTH}
        onSubmit={send}
        onValueChange={(text) => {
          setReply((previous) => ({ ...previous, text }));
        }}
        placeholder={isMine ? "Write a reply" : "Take over to write"}
        rows={2}
        submitShortcut="enter"
        value={reply.text}
      />
      <Button
        disabled={!isMine || isEmpty || pending}
        margin={false}
        size="medium"
        type="submit"
      >
        Send
      </Button>
    </form>
  );
}

/** The open Conversation: what was said, who has it, and who it is with. */
export function InboxConversation({
  adminRoute,
  id,
  onGone,
  staff,
}: {
  adminRoute: string;
  id: string;
  onGone: () => void;
  staff: StaffMember;
}) {
  const { isGone, isLost, messages, view } = useConversation({
    id,
    path: SOCKETS.staff(id),
    view: staffView,
  });

  const [FaqDrawer, , { closeDrawer, openDrawer }] = useDocumentDrawer({
    collectionSlug: "faqs",
  });

  const [faq, setFaq] = useState<FaqDraft>();

  /** Starts an FAQ from a reply and the question before it, for Staff to put in general words. */
  function saveAsFaq(reply: ShownMessage) {
    const question = messages
      .slice(0, messages.indexOf(reply))
      .findLast(({ metadata }) => metadata.author === "visitor");

    setFaq({ question: question?.text ?? "", answer: reply.text });
    openDrawer();
  }

  useEffect(() => {
    if (isGone) {
      onGone();
    }
  }, [isGone, onGone]);

  if (view === null) {
    return <p className={styles.empty}>Loading…</p>;
  }

  return (
    <div className={styles.conversation}>
      <section aria-label="Conversation" className={styles.chat}>
        <Actions id={id} staff={staff} view={view} />
        {isLost ? (
          <output className={styles.notice}>Connecting again…</output>
        ) : null}
        <ScrollArea className={styles.scroll} stickToEnd>
          <ScrollAreaViewport
            aria-label="Messages"
            className={styles.viewport}
            render={<section />}
          >
            <ScrollAreaContent>
              <ol aria-live="polite" className={styles.messages}>
                {messages.map((message) => (
                  <Message
                    key={message.id}
                    message={message}
                    onSaveAsFaq={saveAsFaq}
                  />
                ))}
              </ol>
            </ScrollAreaContent>
          </ScrollAreaViewport>
        </ScrollArea>
        <ReplyForm id={id} isMine={view.staff?.id === staff.id} />
      </section>
      <VisitorDetails adminRoute={adminRoute} visitor={view.visitor} />
      <FaqDrawer
        initialData={faq}
        onSave={() => {
          closeDrawer();
        }}
        redirectAfterCreate={false}
      />
    </div>
  );
}
