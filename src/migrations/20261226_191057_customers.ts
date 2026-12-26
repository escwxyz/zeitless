import type { MigrateUpArgs, MigrateDownArgs } from "@payloadcms/db-d1-sqlite";
import { sql } from "@payloadcms/db-d1-sqlite";

// Splits `users` into Staff (`users`) and `customers`. Written by hand: `payload migrate:create`
// rebuilt `orders` and `checkouts` to point them at `customers`, and D1 ignores
// `PRAGMA foreign_keys=OFF`, so `DROP TABLE orders` would delete every Order's lines.
//
// Renaming `users` to `customers` instead makes SQLite update every reference to it, which is
// right for Orders, Checkouts, sessions and accounts. What else refers to users are `*_rels`
// tables (who created or edited a document), which nothing refers to, so those are rebuilt to
// point at the new `users`.
//
// Staff keep their IDs and choose a new password with "Forgot password": Payload can't read
// Better Auth's hashes. Everyone stays in `customers`, since Staff may have Orders too.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  // Passwords are gone, and everyone signs in again
  await db.run(sql`DELETE FROM \`sessions\`;`)
  await db.run(sql`DELETE FROM \`verifications\`;`)
  await db.run(sql`DELETE FROM \`accounts\` WHERE \`provider_id\` = 'credential';`)

  await db.run(sql`ALTER TABLE \`users\` RENAME TO \`customers\`;`)
  await db.run(sql`DROP INDEX \`users_email_idx\`;`)
  await db.run(sql`DROP INDEX \`users_updated_at_idx\`;`)
  await db.run(sql`DROP INDEX \`users_created_at_idx\`;`)
  await db.run(sql`CREATE UNIQUE INDEX \`customers_email_idx\` ON \`customers\` (\`email\`);`)
  await db.run(sql`CREATE INDEX \`customers_updated_at_idx\` ON \`customers\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`customers_created_at_idx\` ON \`customers\` (\`created_at\`);`)

  await db.run(sql`CREATE TABLE \`users\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`name\` text NOT NULL,
  	\`role\` text DEFAULT 'editor' NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`email\` text NOT NULL,
  	\`reset_password_token\` text,
  	\`reset_password_expiration\` text,
  	\`salt\` text,
  	\`hash\` text,
  	\`reset_password_requested_at\` text,
  	\`login_attempts\` numeric DEFAULT 0,
  	\`lock_until\` text
  );
  `)
  await db.run(sql`CREATE TABLE \`users_sessions\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`_uuid\` text NOT NULL,
  	\`created_at\` text,
  	\`expires_at\` text NOT NULL,
  	\`refresh_count\` numeric,
  	\`refreshed_at\` text,
  	\`label\` text,
  	\`type\` text,
  	\`metadata\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`users_sessions_order_idx\` ON \`users_sessions\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`users_sessions_parent_id_idx\` ON \`users_sessions\` (\`_parent_id\`);`)
  await db.run(sql`CREATE UNIQUE INDEX \`users_sessions_parent_uuid_idx\` ON \`users_sessions\` (\`_parent_id\`,\`_uuid\`);`)
  await db.run(sql`CREATE INDEX \`users_updated_at_idx\` ON \`users\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`users_created_at_idx\` ON \`users\` (\`created_at\`);`)
  await db.run(sql`CREATE UNIQUE INDEX \`users_email_idx\` ON \`users\` (\`email\`);`)
  await db.run(sql`INSERT INTO \`users\` (\`id\`, \`name\`, \`role\`, \`updated_at\`, \`created_at\`, \`email\`)
    SELECT \`id\`, \`name\`, \`role\`, \`updated_at\`, \`created_at\`, lower(\`email\`) FROM \`customers\` WHERE \`role\` IN ('admin', 'editor');`)

  await db.run(sql`ALTER TABLE \`customers\` DROP COLUMN \`role\`;`)
  // SQLite can't drop NOT NULL from a column, so `name` is replaced by a nullable copy
  await db.run(sql`ALTER TABLE \`customers\` ADD \`optional_name\` text;`)
  await db.run(sql`UPDATE \`customers\` SET \`optional_name\` = \`name\`;`)
  await db.run(sql`ALTER TABLE \`customers\` DROP COLUMN \`name\`;`)
  await db.run(sql`ALTER TABLE \`customers\` RENAME COLUMN \`optional_name\` TO \`name\`;`)

  await db.run(sql`DELETE FROM \`users_rels\` WHERE \`parent_id\` NOT IN (SELECT \`id\` FROM \`users\`);`)

  const references = /REFERENCES\s+["`]?customers["`]?/gu

  const tables = await db.all<{ name: string; sql: string }>(
    sql`SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name LIKE '%\\_rels' ESCAPE '\\';`
  )

  for (const table of tables) {
    if (table.sql.search(references) === -1) {
      continue
    }

    const indexes = await db.all<{ sql: string }>(
      sql`SELECT sql FROM sqlite_master WHERE type = 'index' AND tbl_name = ${table.name} AND sql IS NOT NULL;`
    )

    const columns = table.sql.slice(table.sql.indexOf("(")).replaceAll(references, "REFERENCES `users`")
    const rebuilt = `__new_${table.name}`

    await db.run(sql.raw(`CREATE TABLE \`${rebuilt}\` ${columns};`))
    await db.run(sql.raw(
      `INSERT INTO \`${rebuilt}\` SELECT * FROM \`${table.name}\` WHERE \`users_id\` IS NULL OR \`users_id\` IN (SELECT \`id\` FROM \`users\`);`
    ))
    await db.run(sql.raw(`DROP TABLE \`${table.name}\`;`))
    await db.run(sql.raw(`ALTER TABLE \`${rebuilt}\` RENAME TO \`${table.name}\`;`))

    for (const index of indexes) {
      await db.run(sql.raw(`${index.sql};`))
    }
  }

  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`customers_id\` text(36) REFERENCES customers(id);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_customers_id_idx\` ON \`payload_locked_documents_rels\` (\`customers_id\`);`)
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // Passwords were deleted, and Staff and Customers may since share an email address
  throw new Error("This migration can't be undone. Restore the database with D1 Time Travel.")
}
