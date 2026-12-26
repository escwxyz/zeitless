import type { MigrateUpArgs, MigrateDownArgs } from "@payloadcms/db-d1-sqlite";
import { sql } from "@payloadcms/db-d1-sqlite";

// Hand-trimmed from `payload migrate:create`. It generated table rebuilds that are left out:
// - `pieces` and `_pieces_v`, to make `category_id` NOT NULL. D1 ignores `PRAGMA foreign_keys=OFF`,
//   so `DROP TABLE pieces` would run the cascades of every table that references a Piece, and the
//   `checkout_release_reconciliation` view stops the rename. Payload still requires a Category on
//   every save; the column stays nullable.
// - `brands`, `_brands_v` and `payload_locked_documents_rels` in `down`, for the same cascades.
//   Dropping the added columns is enough.
// SQLite only adds a NOT NULL column with a default. Existing Brands get an empty Description,
// which Payload rejects on their next save until Staff write one.
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`search\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`title\` text,
  	\`priority\` numeric,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE INDEX \`search_updated_at_idx\` ON \`search\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`search_created_at_idx\` ON \`search\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`search_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`pieces_id\` text(36),
  	\`brands_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`search\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`pieces_id\`) REFERENCES \`pieces\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`brands_id\`) REFERENCES \`brands\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`search_rels_order_idx\` ON \`search_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`search_rels_parent_idx\` ON \`search_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`search_rels_path_idx\` ON \`search_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`search_rels_pieces_id_idx\` ON \`search_rels\` (\`pieces_id\`);`)
  await db.run(sql`CREATE INDEX \`search_rels_brands_id_idx\` ON \`search_rels\` (\`brands_id\`);`)
  await db.run(sql`ALTER TABLE \`brands\` ADD \`image_id\` text(36) REFERENCES images(id);`)
  await db.run(sql`ALTER TABLE \`brands\` ADD \`description\` text NOT NULL DEFAULT '';`)
  await db.run(sql`ALTER TABLE \`brands\` ADD \`website\` text;`)
  await db.run(sql`CREATE INDEX \`brands_image_idx\` ON \`brands\` (\`image_id\`);`)
  await db.run(sql`ALTER TABLE \`_brands_v\` ADD \`version_image_id\` text(36) REFERENCES images(id);`)
  await db.run(sql`ALTER TABLE \`_brands_v\` ADD \`version_description\` text NOT NULL DEFAULT '';`)
  await db.run(sql`ALTER TABLE \`_brands_v\` ADD \`version_website\` text;`)
  await db.run(sql`CREATE INDEX \`_brands_v_version_version_image_idx\` ON \`_brands_v\` (\`version_image_id\`);`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`search_id\` text(36) REFERENCES search(id);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_search_id_idx\` ON \`payload_locked_documents_rels\` (\`search_id\`);`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP INDEX \`payload_locked_documents_rels_search_id_idx\`;`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` DROP COLUMN \`search_id\`;`)
  await db.run(sql`DROP INDEX \`_brands_v_version_version_image_idx\`;`)
  await db.run(sql`ALTER TABLE \`_brands_v\` DROP COLUMN \`version_website\`;`)
  await db.run(sql`ALTER TABLE \`_brands_v\` DROP COLUMN \`version_description\`;`)
  await db.run(sql`ALTER TABLE \`_brands_v\` DROP COLUMN \`version_image_id\`;`)
  await db.run(sql`DROP INDEX \`brands_image_idx\`;`)
  await db.run(sql`ALTER TABLE \`brands\` DROP COLUMN \`website\`;`)
  await db.run(sql`ALTER TABLE \`brands\` DROP COLUMN \`description\`;`)
  await db.run(sql`ALTER TABLE \`brands\` DROP COLUMN \`image_id\`;`)
  await db.run(sql`DROP TABLE \`search_rels\`;`)
  await db.run(sql`DROP TABLE \`search\`;`)
}
