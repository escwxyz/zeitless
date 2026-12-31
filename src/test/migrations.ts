import type { MigrateUpArgs } from "@payloadcms/db-d1-sqlite";
import { env } from "cloudflare:workers";
import type { BasePayload, Migration } from "payload";
import { z } from "zod";

import { migrations } from "@/migrations";

// Payload types a migration's arguments as `unknown`, while the migrations it generates for D1
// take its D1 adapter's arguments, which are what the adapter passes in
const d1MigrationArgs = z.object({
  db: z.custom<MigrateUpArgs["db"]>(
    (value) => value !== null && value !== undefined
  ),
  payload: z.custom<MigrateUpArgs["payload"]>(
    (value) => value !== null && value !== undefined
  ),
  req: z.custom<MigrateUpArgs["req"]>(
    (value) => value !== null && value !== undefined
  ),
});

/** Payload's own migrations, for `payload.db.migrate()` on the test D1. */
export const forD1 = migrations.map(({ name, up, down }): Migration => ({
  name,
  up: async (args) => {
    await up(d1MigrationArgs.parse(args));
  },
  down: async (args) => {
    await down(d1MigrationArgs.parse(args));
  },
}));

const quoted = (name: string) => `"${name.replaceAll('"', '""')}"`;

const all = async <T>(query: string) => {
  const { results } = await env.DATABASE.prepare(query).all<T>();

  return results;
};

/** Everything it takes to build the migrated database again: its schema, and rows migrations add. */
async function rebuildStatements(): Promise<string[]> {
  const schema = await all<{ type: string; name: string; sql: string }>(
    "SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY rowid"
  );

  const tables = schema.filter(({ type }) => type === "table");

  const inserts = await Promise.all(
    tables.map(async ({ name }) => {
      const columns = await all<{ name: string }>(
        `PRAGMA table_info(${quoted(name)})`
      );

      const names = columns.map((column) => quoted(column.name));

      const values = names
        .map((column) => `quote(${column})`)
        .join(" || ', ' || ");

      const rows = await all<{ row: string }>(
        `SELECT ${values} AS row FROM ${quoted(name)}`
      );

      return rows.map(
        ({ row }) =>
          `INSERT INTO ${quoted(name)} (${names.join(", ")}) VALUES (${row})`
      );
    })
  );

  return [
    // Tables may refer to ones that come later
    "PRAGMA defer_foreign_keys = ON",
    ...tables.map(({ sql }) => sql),
    ...inserts.flat(),
    ...schema.filter(({ type }) => type !== "table").map(({ sql }) => sql),
  ];
}

let migrated: string[] | undefined;

/**
 * Brings the empty test D1 up to date. Payload's migrations run once per Worker; after that, the
 * database they made is built again directly, which takes a fraction of the time.
 */
export async function migrateTestDatabase(payload: BasePayload): Promise<void> {
  if (migrated === undefined) {
    await payload.db.migrate({ migrations: forD1 });
    migrated = await rebuildStatements();

    return;
  }

  await env.DATABASE.batch(
    migrated.map((statement) => env.DATABASE.prepare(statement))
  );
}
