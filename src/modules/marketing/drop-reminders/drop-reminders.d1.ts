export interface Reminder {
  id: string;
  email: string;
  name: string;
  slug: string;
}

const CLAIM_MS = 5 * 60_000;
const BATCH_SIZE = 25;

/** Where Drop Reminders are claimed for sending and marked sent. */
export interface DropReminderStorage {
  /** Claims a batch of unsent reminders for released Drops. */
  claim: (now: Date, dropId?: string) => Promise<Reminder[]>;
  /** Releases a claim, marking the reminder sent when it was queued. */
  finish: (
    id: string,
    claimedAt: Date,
    now: Date,
    queued: boolean
  ) => Promise<void>;
}

export function d1DropReminders(db: D1Database): DropReminderStorage {
  return {
    // Claim a bounded batch in a single write. A crashed run loses its claim after five minutes.
    async claim(now: Date, dropId?: string) {
      const stale = new Date(now.getTime() - CLAIM_MS);

      const { results } = await db
        .prepare(`UPDATE drop_reminders SET claimed_at = ?
        WHERE id IN (
          SELECT r.id FROM drop_reminders r JOIN drops d ON d.id = r.drop_id
          WHERE d.released_at IS NOT NULL AND r.sent_at IS NULL
          AND (r.claimed_at IS NULL OR r.claimed_at <= ?)
          AND (? IS NULL OR r.drop_id = ?)
          ORDER BY r.updated_at, r.id LIMIT ?
        )
        RETURNING id, email,
          (SELECT name FROM drops WHERE id = drop_reminders.drop_id) AS name,
          (SELECT slug FROM drops WHERE id = drop_reminders.drop_id) AS slug`)
        .bind(
          now.toISOString(),
          stale.toISOString(),
          dropId ?? null,
          dropId ?? null,
          BATCH_SIZE
        )
        .all<Reminder>();

      return results;
    },

    async finish(id: string, claimedAt: Date, now: Date, queued: boolean) {
      const at = now.toISOString();
      await db
        .prepare(`UPDATE drop_reminders SET claimed_at = NULL, sent_at = ?, updated_at = ?
        WHERE id = ? AND claimed_at = ? AND sent_at IS NULL`)
        .bind(queued ? at : null, at, id, claimedAt.toISOString())
        .run();
    },
  };
}
