import type { MigrateUpArgs, MigrateDownArgs } from "@payloadcms/db-d1-sqlite";
import { sql } from "@payloadcms/db-d1-sqlite";

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`conversations\` (
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`token_hash\` text NOT NULL,
  	\`status\` text NOT NULL,
  	\`account_id\` text(36),
  	\`email\` text,
  	\`staff_id\` text(36),
  	\`waiting_since\` text,
  	\`late\` integer DEFAULT false NOT NULL,
  	\`last_message_at\` text NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`account_id\`) REFERENCES \`customers\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`staff_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`conversations_token_hash_idx\` ON \`conversations\` (\`token_hash\`);`)
  await db.run(sql`CREATE INDEX \`conversations_status_idx\` ON \`conversations\` (\`status\`);`)
  await db.run(sql`CREATE INDEX \`conversations_account_idx\` ON \`conversations\` (\`account_id\`);`)
  await db.run(sql`CREATE INDEX \`conversations_staff_idx\` ON \`conversations\` (\`staff_id\`);`)
  await db.run(sql`CREATE INDEX \`conversations_last_message_at_idx\` ON \`conversations\` (\`last_message_at\`);`)
  await db.run(sql`CREATE INDEX \`conversations_updated_at_idx\` ON \`conversations\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`conversations_created_at_idx\` ON \`conversations\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`chat_settings\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`enabled\` integer DEFAULT false NOT NULL,
  	\`alert_email\` text,
  	\`updated_at\` text,
  	\`created_at\` text
  );
  `)
  await db.run(sql`CREATE TABLE \`chat_settings_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`chat_settings\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`chat_settings_rels_order_idx\` ON \`chat_settings_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`chat_settings_rels_parent_idx\` ON \`chat_settings_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`chat_settings_rels_path_idx\` ON \`chat_settings_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`chat_settings_rels_users_id_idx\` ON \`chat_settings_rels\` (\`users_id\`);`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`conversations\`;`)
  await db.run(sql`DROP TABLE \`chat_settings\`;`)
  await db.run(sql`DROP TABLE \`chat_settings_rels\`;`)
}
