import { KEPT_KINDS, versionColumn } from "./kept-kinds";
import type { KeptKind } from "./kept-kinds";

const ROW = "versions";

const COLUMNS = KEPT_KINDS.map(versionColumn).join(", ");

export type DataVersions = ReadonlyMap<KeptKind, number>;

export function d1DataVersions(db: D1Database) {
  return {
    /** Every kind's version, from one row. Until the first change there is none, and all are 0. */
    async read(): Promise<DataVersions> {
      const row = await db
        .prepare(`SELECT ${COLUMNS} FROM data_versions WHERE id = ?`)
        .bind(ROW)
        .first<Record<string, number>>();

      return new Map(
        KEPT_KINDS.map((kind) => [kind, row?.[versionColumn(kind)] ?? 0])
      );
    },

    /** In one statement, so of two changes at the same moment both count. */
    async raise(kind: KeptKind): Promise<void> {
      const column = versionColumn(kind);

      await db
        .prepare(
          `INSERT INTO data_versions (id, ${column}) VALUES (?, 1)
           ON CONFLICT (id) DO UPDATE SET ${column} = ${column} + 1`
        )
        .bind(ROW)
        .run();
    },
  };
}
