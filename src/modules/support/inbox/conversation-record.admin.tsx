"use client";

import { Button, useConfig, useDocumentInfo } from "@payloadcms/ui";

import { staffView } from "@/modules/support/conversations/conversation.schema";
import { useConversation } from "@/modules/support/conversations/use-conversation";
import { SOCKETS } from "@/modules/support/support-sockets";

import { useOpenInbox } from "./inbox-chat.admin";
import { Transcript } from "./transcript.component";
import { VisitorDetails } from "./visitor-details.component";

import styles from "./inbox.module.css";

function Record({ id }: { id: string }) {
  const { config } = useConfig();
  const openInbox = useOpenInbox();

  const { isGone, isLost, messages, view } = useConversation({
    id,
    path: SOCKETS.staff(id),
    view: staffView,
  });

  if (isGone) {
    return <p>This Conversation was deleted.</p>;
  }

  if (view === null) {
    return <p>{isLost ? "Connecting again…" : "Loading…"}</p>;
  }

  return (
    <div className={styles.record}>
      <Button
        margin={false}
        onClick={() => {
          openInbox(id);
        }}
        size="medium"
      >
        Open in the chat
      </Button>
      <div className={styles.transcript}>
        <Transcript messages={messages} />
        <VisitorDetails
          adminRoute={config.routes.admin}
          visitor={view.visitor}
        />
      </div>
    </div>
  );
}

/** What was said in the Conversation of this page, which D1 doesn't have (ADR 0011). */
export function ConversationRecord() {
  const { id } = useDocumentInfo();

  return id === undefined ? null : <Record id={String(id)} key={id} />;
}
