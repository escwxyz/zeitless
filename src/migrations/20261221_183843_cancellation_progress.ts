import type { MigrateUpArgs, MigrateDownArgs } from "@payloadcms/db-d1-sqlite";
import { sql } from "@payloadcms/db-d1-sqlite";

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`orders\` ADD \`cancellation_refunded_at\` text;`)
  await db.run(sql`ALTER TABLE \`orders\` ADD \`cancellation_completed_at\` text;`)
  await db.run(sql`ALTER TABLE \`orders_rels\` ADD \`pieces_id\` text(36) REFERENCES pieces(id);`)
  await db.run(sql`CREATE INDEX \`orders_rels_pieces_id_idx\` ON \`orders_rels\` (\`pieces_id\`);`)
  await db.run(sql`ALTER TABLE \`_orders_v\` ADD \`version_cancellation_refunded_at\` text;`)
  await db.run(sql`ALTER TABLE \`_orders_v\` ADD \`version_cancellation_completed_at\` text;`)
  await db.run(sql`ALTER TABLE \`_orders_v_rels\` ADD \`pieces_id\` text(36) REFERENCES pieces(id);`)
  await db.run(sql`CREATE INDEX \`_orders_v_rels_pieces_id_idx\` ON \`_orders_v_rels\` (\`pieces_id\`);`)
  // Orders cancelled before cancellations recorded their progress were refunded, restocked and
  // emailed in one go. Mark them complete so the scheduled work doesn't resume them.
  await db.run(
    sql`UPDATE \`orders\` SET \`cancellation_refunded_at\` = \`cancellation_cancelled_at\`, \`cancellation_completed_at\` = \`cancellation_cancelled_at\` WHERE \`state\` = 'cancelled';`
  )
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_orders_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`INSERT INTO \`__new_orders_rels\`("id", "order", "parent_id", "path", "users_id") SELECT "id", "order", "parent_id", "path", "users_id" FROM \`orders_rels\`;`)
  await db.run(sql`DROP TABLE \`orders_rels\`;`)
  await db.run(sql`ALTER TABLE \`__new_orders_rels\` RENAME TO \`orders_rels\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(sql`CREATE INDEX \`orders_rels_order_idx\` ON \`orders_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`orders_rels_parent_idx\` ON \`orders_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`orders_rels_path_idx\` ON \`orders_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`orders_rels_users_id_idx\` ON \`orders_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`__new__orders_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_orders_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`INSERT INTO \`__new__orders_v_rels\`("id", "order", "parent_id", "path", "users_id") SELECT "id", "order", "parent_id", "path", "users_id" FROM \`_orders_v_rels\`;`)
  await db.run(sql`DROP TABLE \`_orders_v_rels\`;`)
  await db.run(sql`ALTER TABLE \`__new__orders_v_rels\` RENAME TO \`_orders_v_rels\`;`)
  await db.run(sql`CREATE INDEX \`_orders_v_rels_order_idx\` ON \`_orders_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_orders_v_rels_parent_idx\` ON \`_orders_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_orders_v_rels_path_idx\` ON \`_orders_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_orders_v_rels_users_id_idx\` ON \`_orders_v_rels\` (\`users_id\`);`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`cancellation_refunded_at\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`cancellation_completed_at\`;`)
  await db.run(sql`ALTER TABLE \`_orders_v\` DROP COLUMN \`version_cancellation_refunded_at\`;`)
  await db.run(sql`ALTER TABLE \`_orders_v\` DROP COLUMN \`version_cancellation_completed_at\`;`)
}
