import { Button, Link, useConfig } from "@payloadcms/ui";
import { XIcon } from "@phosphor-icons/react";
import { formatAdminURL } from "payload/shared";
import { useState } from "react";

import type { StaffMember } from "@/modules/support/conversations/conversation.schema";

import { canAskToNotify } from "./alerts";
import { InboxConversation } from "./inbox-conversation.component";
import { InboxList } from "./inbox-list.component";
import type { InboxEntry } from "./inbox.schema";
import type { InboxConnection } from "./use-inbox";

import styles from "./inbox.module.css";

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

/** The current Conversations in a list, and the chosen one beside it. */
export function InboxPanel({
  connection,
  entries,
  onClose,
  onSelect,
  selectedId,
  staff,
}: {
  connection: InboxConnection;
  entries: InboxEntry[] | null;
  onClose: () => void;
  onSelect: (id: string | null) => void;
  selectedId: string | null;
  staff: StaffMember;
}) {
  const { config } = useConfig();
  const adminRoute = config.routes.admin;

  return (
    <div className={styles.content} data-selected={selectedId !== null}>
      <header className={styles.header}>
        <h2 className={styles.title}>Chat</h2>
        <NotificationOffer />
        <Link
          href={formatAdminURL({
            adminRoute,
            path: "/collections/conversations",
          })}
          onClick={onClose}
        >
          All Conversations
        </Link>
        <button
          aria-label="Close chat"
          className={styles.dismiss}
          onClick={onClose}
          type="button"
        >
          <XIcon aria-hidden="true" size={16} />
        </button>
      </header>
      {connection === "connected" ? null : (
        <p className={styles.notice} role="alert">
          {connection === "lost"
            ? "The connection was lost. Connecting again…"
            : "You are signed out. Reload the page to sign in."}
        </p>
      )}
      <div className={styles.columns}>
        <nav aria-label="Current Conversations" className={styles.side}>
          {entries === null ? (
            <p className={styles.empty}>Loading…</p>
          ) : (
            <InboxList
              entries={entries}
              onSelect={onSelect}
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
                    onSelect(null);
                  }}
                  size="medium"
                >
                  Back to the list
                </Button>
              </div>
              <InboxConversation
                adminRoute={adminRoute}
                id={selectedId}
                key={selectedId}
                onGone={() => {
                  onSelect(null);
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
