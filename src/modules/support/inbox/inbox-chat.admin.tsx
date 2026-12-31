"use client";

import { useAuth } from "@payloadcms/ui";
import { ChatTextIcon } from "@phosphor-icons/react";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@ui-sdk/react/collapsible";
import {
  createContext,
  lazy,
  Suspense,
  use,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";

import type { StaffMember } from "@/modules/support/conversations/conversation.schema";
import { hasRole, STAFF_ROLES } from "@/modules/system/auth/roles";

import { inOnePage, notify } from "./alerts";
import type { InboxEntry } from "./inbox.schema";
import { useInbox } from "./use-inbox";

import styles from "./inbox.module.css";

// Most admin pages are opened for other work, so they don't load what it takes
const InboxPanel = lazy(async () => {
  const { InboxPanel: component } = await import("./inbox-panel.component");

  return { default: component };
});

interface InboxState {
  isOpen: boolean;
  selectedId: string | null;
}

const OpenInbox = createContext<(conversationId: string) => void>(() => {
  // Nobody is signed in
});

/** Opens a Conversation in the chat that is on every admin page. */
export const useOpenInbox = () => use(OpenInbox);

/** Whether the visitor waits for this member of Staff, or for anyone. */
const isAwaited = (
  { staff, status, waitingSince }: InboxEntry,
  staffId: string
) =>
  status === "waiting" ||
  (status === "staff" && staff?.id === staffId && waitingSince !== null);

function InboxChat({
  onChange,
  staff,
  state: { isOpen, selectedId },
}: {
  onChange: (state: InboxState) => void;
  staff: StaffMember;
  state: InboxState;
}) {
  const trigger = useRef<HTMLButtonElement>(null);

  const { entries, state: connection } = useInbox((alert) => {
    if (alert.staffId !== null && alert.staffId !== staff.id) {
      return;
    }

    inOnePage(alert, () => {
      const isInView =
        isOpen && alert.conversationId === selectedId && document.hasFocus();

      if (!(isInView && alert.reason === "message")) {
        notify(alert, () => {
          onChange({ isOpen: true, selectedId: alert.conversationId });
        });
      }
    });
  });

  const awaited =
    entries?.filter((entry) => isAwaited(entry, staff.id)).length ?? 0;

  return (
    <Collapsible
      className={styles.inbox}
      onOpenChange={(open) => {
        onChange({ isOpen: open, selectedId });
      }}
      open={isOpen}
    >
      <CollapsibleTrigger
        aria-label={awaited === 0 ? "Chat" : `Chat, ${awaited} waiting`}
        className={styles.trigger}
        ref={trigger}
      >
        <ChatTextIcon aria-hidden="true" size={22} />
        {awaited === 0 ? null : (
          <span aria-hidden="true" className={styles.count}>
            {awaited}
          </span>
        )}
      </CollapsibleTrigger>
      <CollapsiblePanel
        aria-label="Chat"
        className={styles.panel}
        keepMounted
        onKeyDown={(event) => {
          // React also passes on what happens in the drawers and dialogs opened from here
          const isInside = event.nativeEvent
            .composedPath()
            .includes(event.currentTarget);

          if (event.key === "Escape" && isInside && !event.defaultPrevented) {
            onChange({ isOpen: false, selectedId });
            trigger.current?.focus();
          }
        }}
        render={<section />}
      >
        <Suspense fallback={<p className={styles.empty}>Loading…</p>}>
          <InboxPanel
            connection={connection}
            entries={entries}
            onClose={() => {
              onChange({ isOpen: false, selectedId });
              trigger.current?.focus();
            }}
            onSelect={(id) => {
              onChange({ isOpen: true, selectedId: id });
            }}
            selectedId={selectedId}
            staff={staff}
          />
        </Suspense>
      </CollapsiblePanel>
    </Collapsible>
  );
}

/** Puts the chat on every admin page, for as long as Staff are signed in. */
export function InboxProvider({ children }: { children?: ReactNode }) {
  const { user } = useAuth();

  const [state, setState] = useState<InboxState>({
    isOpen: false,
    selectedId: null,
  });

  const open = useMemo(
    () => (selectedId: string) => {
      setState({ isOpen: true, selectedId });
    },
    []
  );

  return (
    <OpenInbox value={open}>
      {children}
      {user && hasRole(user, ...STAFF_ROLES) ? (
        <InboxChat
          key={user.id}
          onChange={setState}
          staff={{ id: user.id, name: user.name }}
          state={state}
        />
      ) : null}
    </OpenInbox>
  );
}
