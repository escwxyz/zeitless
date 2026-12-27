import { DAY_MS, MINUTE_MS } from "@/lib/clock";

import { CONFIRMATION_DAYS } from "./confirmation";

const RESEND_AFTER_MS = 5 * MINUTE_MS;
const SYNC_RETRY_MS = 10 * MINUTE_MS;
const SYNC_BATCH_SIZE = 5;

export interface ConfirmedSubscriber {
  id: string;
  email: string;
  confirmedAt: string;
}

const ago = (now: Date, ms: number) =>
  new Date(now.getTime() - ms).toISOString();

/** Where sign-ups are kept. Each move is a single write, so two requests can't both make it. */
export function d1Subscribers(db: D1Database) {
  return {
    /**
     * Records a sign-up. Returns `false` when the address was sent a confirmation moments ago, so
     * nobody can flood someone else's inbox.
     */
    async request(
      email: string,
      tokenHash: string,
      now: Date
    ): Promise<boolean> {
      const at = now.toISOString();

      const { results } = await db
        .prepare(`INSERT INTO subscribers
          (id, email, requested_at, token_hash, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT (email) DO UPDATE SET
          requested_at = excluded.requested_at,
          token_hash = excluded.token_hash,
          updated_at = excluded.updated_at
        WHERE subscribers.token_hash IS NULL OR subscribers.requested_at <= ?
        RETURNING id`)
        .bind(
          crypto.randomUUID(),
          email,
          at,
          tokenHash,
          at,
          at,
          ago(now, RESEND_AFTER_MS)
        )
        .all();

      return results.length > 0;
    },

    /** Forgets a link that was never sent, so the address can sign up again right away. */
    async forgetLink(tokenHash: string): Promise<void> {
      await db
        .prepare(
          "UPDATE subscribers SET token_hash = NULL WHERE token_hash = ?"
        )
        .bind(tokenHash)
        .run();
    },

    /** Confirms the sign-up behind a link, unless the link is unknown or too old. */
    async confirm(tokenHash: string, now: Date): Promise<boolean> {
      const at = now.toISOString();

      const { results } = await db
        .prepare(`UPDATE subscribers SET confirmed_at = ?, updated_at = ?
        WHERE token_hash = ? AND requested_at > ? RETURNING id`)
        .bind(at, at, tokenHash, ago(now, CONFIRMATION_DAYS * DAY_MS))
        .all();

      return results.length > 0;
    },

    /** Claims a batch of Subscribers whose last confirmation Resend doesn't know of yet. */
    async claimUnsynced(now: Date): Promise<ConfirmedSubscriber[]> {
      const { results } = await db
        .prepare(`UPDATE subscribers SET sync_attempted_at = ?
        WHERE id IN (
          SELECT id FROM subscribers
          WHERE confirmed_at IS NOT NULL
          AND (synced_at IS NULL OR synced_at < confirmed_at)
          AND (sync_attempted_at IS NULL OR sync_attempted_at <= ?)
          ORDER BY sync_attempted_at, confirmed_at LIMIT ?
        )
        RETURNING id, email, confirmed_at AS confirmedAt`)
        .bind(now.toISOString(), ago(now, SYNC_RETRY_MS), SYNC_BATCH_SIZE)
        .all<ConfirmedSubscriber>();

      return results;
    },

    /** Marks a confirmation synced, unless they confirmed again in the meantime. */
    async markSynced(
      { id, confirmedAt }: ConfirmedSubscriber,
      now: Date
    ): Promise<void> {
      await db
        .prepare(
          "UPDATE subscribers SET synced_at = ? WHERE id = ? AND confirmed_at = ?"
        )
        .bind(now.toISOString(), id, confirmedAt)
        .run();
    },

    /** Deletes addresses that never confirmed, once their link no longer works. */
    async deleteUnconfirmed(now: Date): Promise<void> {
      await db
        .prepare(
          "DELETE FROM subscribers WHERE confirmed_at IS NULL AND requested_at <= ?"
        )
        .bind(ago(now, CONFIRMATION_DAYS * DAY_MS))
        .run();
    },
  };
}

export type SubscriberStorage = ReturnType<typeof d1Subscribers>;
