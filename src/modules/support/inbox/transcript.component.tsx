import { Button, useDocumentDrawer } from "@payloadcms/ui";
import {
  ScrollArea,
  ScrollAreaContent,
  ScrollAreaViewport,
} from "@ui-sdk/react/scroll-area";
import { useState } from "react";

import { messageParts } from "@/modules/support/conversations/message-links";
import type { ShownMessage } from "@/modules/support/conversations/use-conversation";
import type { Faq } from "@/payload-types";

import styles from "./inbox.module.css";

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

/** What was said in a Conversation, as Staff see it. */
export function Transcript({ messages }: { messages: ShownMessage[] }) {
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

  return (
    <>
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
      <FaqDrawer
        initialData={faq}
        onSave={() => {
          closeDrawer();
        }}
        redirectAfterCreate={false}
      />
    </>
  );
}
