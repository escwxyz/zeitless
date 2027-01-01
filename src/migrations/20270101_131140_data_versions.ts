import type { MigrateUpArgs, MigrateDownArgs } from '@payloadcms/db-d1-sqlite'
import { sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`data_versions\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`brands\` numeric DEFAULT 0 NOT NULL,
  	\`categories\` numeric DEFAULT 0 NOT NULL,
  	\`styles\` numeric DEFAULT 0 NOT NULL,
  	\`articles\` numeric DEFAULT 0 NOT NULL,
  	\`article_categories\` numeric DEFAULT 0 NOT NULL,
  	\`exchange_rates\` numeric DEFAULT 0 NOT NULL,
  	\`shipping_zones\` numeric DEFAULT 0 NOT NULL,
  	\`site_settings\` numeric DEFAULT 0 NOT NULL,
  	\`chat_settings\` numeric DEFAULT 0 NOT NULL,
  	\`legal_pages\` numeric DEFAULT 0 NOT NULL,
  	\`updated_at\` text,
  	\`created_at\` text
  );
  `)
  await db.run(sql`CREATE TABLE \`data_versions_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`data_versions\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`data_versions_rels_order_idx\` ON \`data_versions_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`data_versions_rels_parent_idx\` ON \`data_versions_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`data_versions_rels_path_idx\` ON \`data_versions_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`data_versions_rels_users_id_idx\` ON \`data_versions_rels\` (\`users_id\`);`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`data_versions\`;`)
  await db.run(sql`DROP TABLE \`data_versions_rels\`;`)
}
