"use client";

import { Button, SetStepNav } from "@payloadcms/ui";
import { useState } from "react";

import type { StaffMember } from "@/modules/support/conversations/conversation.schema";

import { canAskToNotify, notify } from "./alerts";
import { InboxConversation } from "./inbox-conversation.component";
import { InboxList } from "./inbox-list.component";
import type { InboxAlert } from "./inbox.schema";
import { useInbox } from "./use-inbox";

import styles from "./inbox.module.css";

const BREADCRUMB = [{ label: "Inbox" }];

/** Offers notifications, which browsers only let a page ask for once someone presses a button. */
function NotificationOffer() {
  const [isOffered, setIsOffered] = useState(canAskToNotify);

  async function ask() {
    await Notification.requestPermission();
    setIsOffered(canAskToNotify());
  }

  return isOffered ? (
    <Button
      buttonStyle="secondary"
      margin={false}
      onClick={() => {
        void ask();
      }}
      size="medium"
    >
      Turn on notifications
    </Button>
  ) : null;
}

/** The inbox: every open Conversation in a list, and the chosen one beside it. */
export function InboxView({
  adminRoute,
  initialId,
  staff,
}: {
  adminRoute: string;
  initialId: string | null;
  staff: StaffMember;
}) {
  const [selectedId, setSelectedId] = useState(initialId);

  function select(id: string | null) {
    setSelectedId(id);
    const url = new URL(window.location.href);

    if (id === null) {
      url.searchParams.delete("conversation");
    } else {
      url.searchParams.set("conversation", id);
    }

    window.history.replaceState(window.history.state, "", url);
  }

  const { entries, state } = useInbox((alert: InboxAlert) => {
    const isForMe = alert.staffId === null || alert.staffId === staff.id;
    const isInView = alert.conversationId === selectedId && document.hasFocus();

    if (isForMe && !(isInView && alert.reason === "message")) {
      notify(alert, () => {
        select(alert.conversationId);
      });
    }
  });

  return (
    <div className={styles.inbox} data-selected={selectedId !== null}>
      <SetStepNav nav={BREADCRUMB} />
      <header className={styles.header}>
        <h1>Inbox</h1>
        <NotificationOffer />
      </header>
      {state === "connected" ? null : (
        <p className={styles.notice} role="alert">
          {state === "lost"
            ? "The connection was lost. Connecting again…"
            : "You are signed out. Reload the page to sign in."}
        </p>
      )}
      <div className={styles.columns}>
        <nav aria-label="Conversations" className={styles.side}>
          {entries === null ? (
            <p className={styles.empty}>Loading…</p>
          ) : (
            <InboxList
              entries={entries}
              onSelect={select}
              selectedId={selectedId}
              staffId={staff.id}
            />
          )}
        </nav>
        <div className={styles.main}>
          {selectedId === null ? (
            <p className={styles.empty}>Choose a Conversation to read it.</p>
          ) : (
            <>
              <div className={styles.back}>
                <Button
                  buttonStyle="secondary"
                  margin={false}
                  onClick={() => {
                    select(null);
                  }}
                  size="medium"
                >
                  All Conversations
                </Button>
              </div>
              <InboxConversation
                adminRoute={adminRoute}
                id={selectedId}
                key={selectedId}
                onGone={() => {
                  select(null);
                }}
                staff={staff}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
