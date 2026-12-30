import type { InboxEntry } from "./inbox.schema";
import { TimeAgo } from "./time-ago.component";

import styles from "./inbox.module.css";

/** Who has the Conversation, as the signed-in member of Staff reads it. */
function statusOf({ late, staff, status }: InboxEntry, staffId: string) {
  switch (status) {
    case "waiting": {
      return "Waiting";
    }

    case "staff": {
      const holder = staff?.id === staffId ? "You" : (staff?.name ?? "Staff");

      return late ? `${holder} · no reply yet` : holder;
    }

    case "closed": {
      return "Closed";
    }

    case "assistant": {
      return "Assistant";
    }

    default: {
      return null;
    }
  }
}

export function InboxList({
  entries,
  onSelect,
  selectedId,
  staffId,
}: {
  entries: InboxEntry[];
  onSelect: (id: string) => void;
  selectedId: string | null;
  staffId: string;
}) {
  if (entries.length === 0) {
    return <p className={styles.empty}>No Conversations yet.</p>;
  }

  return (
    <ul className={styles.list}>
      {entries.map((entry) => (
        <li key={entry.id}>
          <button
            aria-current={entry.id === selectedId}
            className={styles.entry}
            data-late={entry.late}
            data-status={entry.status}
            onClick={() => {
              onSelect(entry.id);
            }}
            type="button"
          >
            <span className={styles.visitor}>{entry.visitor ?? "Visitor"}</span>
            <span className={styles.when}>
              <TimeAgo at={entry.waitingSince ?? entry.lastMessageAt} />
            </span>
            <span className={styles.status}>{statusOf(entry, staffId)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
