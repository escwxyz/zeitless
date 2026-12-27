import { INTERRUPTED_AFTER_MS } from "./announcement-status";
import type { AnnouncementRecord } from "./announcement-status";

export interface AnnouncedDrop {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  dropLimit: number | null;
  releaseAt: string;
  releasedAt: string | null;
}

/** Where announcements are kept. Each move is a single write, so only one request can make it. */
export function d1DropAnnouncements(db: D1Database) {
  return {
    async findDrop(dropId: string): Promise<AnnouncedDrop | null> {
      return await db
        .prepare(`SELECT id, name, slug, description, drop_limit AS dropLimit,
          release_at AS releaseAt, released_at AS releasedAt
        FROM drops WHERE id = ?`)
        .bind(dropId)
        .first<AnnouncedDrop>();
    },

    async find(dropId: string): Promise<AnnouncementRecord | null> {
      return await db
        .prepare(`SELECT send_at AS sendAt, release_at AS approvedReleaseAt,
          claimed_at AS claimedAt, broadcast_id AS broadcastId
        FROM drop_announcements WHERE drop_id = ?`)
        .bind(dropId)
        .first<AnnouncementRecord>();
    },

    /**
     * Schedules a Drop's announcement, or moves it. Returns `false` when it was sent already, or
     * would be sent after the release.
     */
    async schedule(dropId: string, sendAt: Date, now: Date): Promise<boolean> {
      const at = now.toISOString();

      const { results } = await db
        .prepare(`INSERT INTO drop_announcements
          (id, drop_id, send_at, release_at, created_at, updated_at)
        SELECT ?, id, ?, release_at, ?, ? FROM drops
        WHERE id = ? AND released_at IS NULL AND release_at > ?
        ON CONFLICT (drop_id) DO UPDATE SET
          send_at = excluded.send_at,
          release_at = excluded.release_at,
          updated_at = excluded.updated_at
        WHERE drop_announcements.claimed_at IS NULL
        RETURNING id`)
        .bind(
          crypto.randomUUID(),
          sendAt.toISOString(),
          at,
          at,
          dropId,
          sendAt.toISOString()
        )
        .all();

      return results.length > 0;
    },

    /** Claims the announcements that are due, for this caller alone to send. */
    async claim(now: Date, dropId?: string): Promise<string[]> {
      const at = now.toISOString();

      const { results } = await db
        .prepare(`UPDATE drop_announcements SET claimed_at = ?, updated_at = ?
        WHERE claimed_at IS NULL AND id IN (
          SELECT a.id FROM drop_announcements a JOIN drops d ON d.id = a.drop_id
          WHERE a.send_at <= ? AND d.released_at IS NULL AND d.release_at > ?
          AND d.release_at = a.release_at AND (? IS NULL OR d.id = ?)
        )
        RETURNING drop_id AS dropId`)
        .bind(at, at, at, at, dropId ?? null, dropId ?? null)
        .all<{ dropId: string }>();

      return results.map((row) => row.dropId);
    },

    /** Whether Staff approved this release time, and it is still the Drop's and still ahead. */
    async isApproved(
      dropId: string,
      releaseAt: string,
      now: Date
    ): Promise<boolean> {
      const approved = await db
        .prepare(`SELECT a.id FROM drop_announcements a
        JOIN drops d ON d.id = a.drop_id
        WHERE d.id = ? AND a.release_at = ? AND d.release_at = ?
        AND d.released_at IS NULL AND d.release_at > ?`)
        .bind(dropId, releaseAt, releaseAt, now.toISOString())
        .first();

      return approved !== null;
    },

    async markSent(dropId: string, broadcastId: string): Promise<void> {
      await db
        .prepare(
          "UPDATE drop_announcements SET broadcast_id = ? WHERE drop_id = ?"
        )
        .bind(broadcastId, dropId)
        .run();
    },

    /** Gives up a claim on one that certainly wasn't sent. */
    async release(dropId: string): Promise<void> {
      await db
        .prepare(
          "UPDATE drop_announcements SET claimed_at = NULL WHERE drop_id = ? AND broadcast_id IS NULL"
        )
        .bind(dropId)
        .run();
    },

    /** Forgets one that wasn't sent, or whose sending was interrupted. */
    async cancel(dropId: string, now: Date): Promise<boolean> {
      const interrupted = new Date(now.getTime() - INTERRUPTED_AFTER_MS);

      const { results } = await db
        .prepare(`DELETE FROM drop_announcements
        WHERE drop_id = ? AND broadcast_id IS NULL
        AND (claimed_at IS NULL OR claimed_at <= ?)
        RETURNING id`)
        .bind(dropId, interrupted.toISOString())
        .all();

      return results.length > 0;
    },
  };
}

export type AnnouncementStorage = ReturnType<typeof d1DropAnnouncements>;
