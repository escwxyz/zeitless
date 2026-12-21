/** Where Drop releases are recorded. */
export interface DropStorage {
  /** Publishes every due Drop's Pieces and marks it released. Returns how many Drops released. */
  publish: (now: Date, dropId?: string) => Promise<number>;
}

/** D1 publishes the Pieces and records the release in the same transaction. */
export function d1Drops(db: D1Database): DropStorage {
  return {
    async publish(now: Date, dropId?: string) {
      const at = now.toISOString();

      const due =
        "released_at IS NULL AND release_at <= ? AND (? IS NULL OR id = ?)";

      const [, drops] = await db.batch([
        db
          .prepare(`UPDATE pieces SET state = 'available', updated_at = ?
          WHERE state = 'scheduled' AND drop_id IN (SELECT id FROM drops WHERE ${due})`)
          .bind(at, at, dropId ?? null, dropId ?? null),
        db
          .prepare(
            `UPDATE drops SET released_at = ?, updated_at = ? WHERE ${due}`
          )
          .bind(at, at, at, dropId ?? null, dropId ?? null),
      ]);

      return drops.meta.changes;
    },
  };
}
