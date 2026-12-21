import type { MigrateUpArgs, MigrateDownArgs } from "@payloadcms/db-d1-sqlite";
import { sql } from "@payloadcms/db-d1-sqlite";

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`pieces_measurements\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`name\` text NOT NULL,
  	\`cm\` numeric NOT NULL,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`pieces\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`pieces_measurements_order_idx\` ON \`pieces_measurements\` (\`_order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`pieces_measurements_parent_id_idx\` ON \`pieces_measurements\` (\`_parent_id\`);`
  );
  await db.run(
    sql`CREATE UNIQUE INDEX \`pieces_measurements_parent_uuid_idx\` ON \`pieces_measurements\` (\`_parent_id\`,\`_uuid\`);`
  );
  await db.run(sql`CREATE TABLE \`pieces_price_history\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`price\` numeric NOT NULL,
  	\`from\` text NOT NULL,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`pieces\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`pieces_price_history_order_idx\` ON \`pieces_price_history\` (\`_order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`pieces_price_history_parent_id_idx\` ON \`pieces_price_history\` (\`_parent_id\`);`
  );
  await db.run(
    sql`CREATE UNIQUE INDEX \`pieces_price_history_parent_uuid_idx\` ON \`pieces_price_history\` (\`_parent_id\`,\`_uuid\`);`
  );
  await db.run(sql`CREATE TABLE \`pieces\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`state\` text DEFAULT 'draft' NOT NULL,
  	\`drop_id\` text(36),
  	\`title\` text NOT NULL,
  	\`slug\` text NOT NULL,
  	\`description\` text,
  	\`category_id\` text(36),
  	\`season_year\` numeric,
  	\`season_half\` text,
  	\`era\` text,
  	\`size_label\` text NOT NULL,
  	\`condition\` text NOT NULL,
  	\`fit\` text,
  	\`condition_note\` text,
  	\`price\` numeric,
  	\`cost\` numeric,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`drop_id\`) REFERENCES \`drops\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`category_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`pieces_state_idx\` ON \`pieces\` (\`state\`);`
  );
  await db.run(
    sql`CREATE INDEX \`pieces_drop_idx\` ON \`pieces\` (\`drop_id\`);`
  );
  await db.run(
    sql`CREATE UNIQUE INDEX \`pieces_slug_idx\` ON \`pieces\` (\`slug\`);`
  );
  await db.run(
    sql`CREATE INDEX \`pieces_category_idx\` ON \`pieces\` (\`category_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`pieces_updated_at_idx\` ON \`pieces\` (\`updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`pieces_created_at_idx\` ON \`pieces\` (\`created_at\`);`
  );
  await db.run(sql`CREATE TABLE \`pieces_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`images_id\` text(36),
  	\`brands_id\` text(36),
  	\`styles_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`pieces\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`images_id\`) REFERENCES \`images\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`brands_id\`) REFERENCES \`brands\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`styles_id\`) REFERENCES \`styles\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`pieces_rels_order_idx\` ON \`pieces_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`pieces_rels_parent_idx\` ON \`pieces_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`pieces_rels_path_idx\` ON \`pieces_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`pieces_rels_images_id_idx\` ON \`pieces_rels\` (\`images_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`pieces_rels_brands_id_idx\` ON \`pieces_rels\` (\`brands_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`pieces_rels_styles_id_idx\` ON \`pieces_rels\` (\`styles_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`pieces_rels_users_id_idx\` ON \`pieces_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`_pieces_v_version_measurements\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`name\` text NOT NULL,
  	\`cm\` numeric NOT NULL,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_pieces_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_pieces_v_version_measurements_order_idx\` ON \`_pieces_v_version_measurements\` (\`_order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_pieces_v_version_measurements_parent_id_idx\` ON \`_pieces_v_version_measurements\` (\`_parent_id\`);`
  );
  await db.run(sql`CREATE TABLE \`_pieces_v_version_price_history\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`price\` numeric NOT NULL,
  	\`from\` text NOT NULL,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_pieces_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_pieces_v_version_price_history_order_idx\` ON \`_pieces_v_version_price_history\` (\`_order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_pieces_v_version_price_history_parent_id_idx\` ON \`_pieces_v_version_price_history\` (\`_parent_id\`);`
  );
  await db.run(sql`CREATE TABLE \`_pieces_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_state\` text DEFAULT 'draft' NOT NULL,
  	\`version_drop_id\` text(36),
  	\`version_title\` text NOT NULL,
  	\`version_slug\` text NOT NULL,
  	\`version_description\` text,
  	\`version_category_id\` text(36),
  	\`version_season_year\` numeric,
  	\`version_season_half\` text,
  	\`version_era\` text,
  	\`version_size_label\` text NOT NULL,
  	\`version_condition\` text NOT NULL,
  	\`version_fit\` text,
  	\`version_condition_note\` text,
  	\`version_price\` numeric,
  	\`version_cost\` numeric,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`pieces\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_drop_id\`) REFERENCES \`drops\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_category_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_pieces_v_parent_idx\` ON \`_pieces_v\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_pieces_v_version_version_state_idx\` ON \`_pieces_v\` (\`version_state\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_pieces_v_version_version_drop_idx\` ON \`_pieces_v\` (\`version_drop_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_pieces_v_version_version_slug_idx\` ON \`_pieces_v\` (\`version_slug\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_pieces_v_version_version_category_idx\` ON \`_pieces_v\` (\`version_category_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_pieces_v_version_version_updated_at_idx\` ON \`_pieces_v\` (\`version_updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_pieces_v_version_version_created_at_idx\` ON \`_pieces_v\` (\`version_created_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_pieces_v_created_at_idx\` ON \`_pieces_v\` (\`created_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_pieces_v_updated_at_idx\` ON \`_pieces_v\` (\`updated_at\`);`
  );
  await db.run(sql`CREATE TABLE \`_pieces_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`images_id\` text(36),
  	\`brands_id\` text(36),
  	\`styles_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_pieces_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`images_id\`) REFERENCES \`images\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`brands_id\`) REFERENCES \`brands\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`styles_id\`) REFERENCES \`styles\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_pieces_v_rels_order_idx\` ON \`_pieces_v_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_pieces_v_rels_parent_idx\` ON \`_pieces_v_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_pieces_v_rels_path_idx\` ON \`_pieces_v_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_pieces_v_rels_images_id_idx\` ON \`_pieces_v_rels\` (\`images_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_pieces_v_rels_brands_id_idx\` ON \`_pieces_v_rels\` (\`brands_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_pieces_v_rels_styles_id_idx\` ON \`_pieces_v_rels\` (\`styles_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_pieces_v_rels_users_id_idx\` ON \`_pieces_v_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`drops\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`name\` text NOT NULL,
  	\`slug\` text NOT NULL,
  	\`release_at\` text NOT NULL,
  	\`released_at\` text,
  	\`drop_limit\` numeric,
  	\`description\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `);
  await db.run(
    sql`CREATE UNIQUE INDEX \`drops_slug_idx\` ON \`drops\` (\`slug\`);`
  );
  await db.run(
    sql`CREATE INDEX \`drops_updated_at_idx\` ON \`drops\` (\`updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`drops_created_at_idx\` ON \`drops\` (\`created_at\`);`
  );
  await db.run(sql`CREATE TABLE \`drops_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`drops\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`drops_rels_order_idx\` ON \`drops_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`drops_rels_parent_idx\` ON \`drops_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`drops_rels_path_idx\` ON \`drops_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`drops_rels_users_id_idx\` ON \`drops_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`_drops_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_name\` text NOT NULL,
  	\`version_slug\` text NOT NULL,
  	\`version_release_at\` text NOT NULL,
  	\`version_released_at\` text,
  	\`version_drop_limit\` numeric,
  	\`version_description\` text,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`drops\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_drops_v_parent_idx\` ON \`_drops_v\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_drops_v_version_version_slug_idx\` ON \`_drops_v\` (\`version_slug\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_drops_v_version_version_updated_at_idx\` ON \`_drops_v\` (\`version_updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_drops_v_version_version_created_at_idx\` ON \`_drops_v\` (\`version_created_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_drops_v_created_at_idx\` ON \`_drops_v\` (\`created_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_drops_v_updated_at_idx\` ON \`_drops_v\` (\`updated_at\`);`
  );
  await db.run(sql`CREATE TABLE \`_drops_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_drops_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_drops_v_rels_order_idx\` ON \`_drops_v_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_drops_v_rels_parent_idx\` ON \`_drops_v_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_drops_v_rels_path_idx\` ON \`_drops_v_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_drops_v_rels_users_id_idx\` ON \`_drops_v_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`brands\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`name\` text NOT NULL,
  	\`slug\` text NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `);
  await db.run(
    sql`CREATE UNIQUE INDEX \`brands_name_idx\` ON \`brands\` (\`name\`);`
  );
  await db.run(
    sql`CREATE UNIQUE INDEX \`brands_slug_idx\` ON \`brands\` (\`slug\`);`
  );
  await db.run(
    sql`CREATE INDEX \`brands_updated_at_idx\` ON \`brands\` (\`updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`brands_created_at_idx\` ON \`brands\` (\`created_at\`);`
  );
  await db.run(sql`CREATE TABLE \`brands_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`brands\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`brands_rels_order_idx\` ON \`brands_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`brands_rels_parent_idx\` ON \`brands_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`brands_rels_path_idx\` ON \`brands_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`brands_rels_users_id_idx\` ON \`brands_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`_brands_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_name\` text NOT NULL,
  	\`version_slug\` text NOT NULL,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`brands\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_brands_v_parent_idx\` ON \`_brands_v\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_brands_v_version_version_name_idx\` ON \`_brands_v\` (\`version_name\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_brands_v_version_version_slug_idx\` ON \`_brands_v\` (\`version_slug\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_brands_v_version_version_updated_at_idx\` ON \`_brands_v\` (\`version_updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_brands_v_version_version_created_at_idx\` ON \`_brands_v\` (\`version_created_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_brands_v_created_at_idx\` ON \`_brands_v\` (\`created_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_brands_v_updated_at_idx\` ON \`_brands_v\` (\`updated_at\`);`
  );
  await db.run(sql`CREATE TABLE \`_brands_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_brands_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_brands_v_rels_order_idx\` ON \`_brands_v_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_brands_v_rels_parent_idx\` ON \`_brands_v_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_brands_v_rels_path_idx\` ON \`_brands_v_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_brands_v_rels_users_id_idx\` ON \`_brands_v_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`categories\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`name\` text NOT NULL,
  	\`slug\` text NOT NULL,
  	\`parent_id\` text(36),
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE UNIQUE INDEX \`categories_slug_idx\` ON \`categories\` (\`slug\`);`
  );
  await db.run(
    sql`CREATE INDEX \`categories_parent_idx\` ON \`categories\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`categories_updated_at_idx\` ON \`categories\` (\`updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`categories_created_at_idx\` ON \`categories\` (\`created_at\`);`
  );
  await db.run(sql`CREATE TABLE \`categories_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`categories_rels_order_idx\` ON \`categories_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`categories_rels_parent_idx\` ON \`categories_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`categories_rels_path_idx\` ON \`categories_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`categories_rels_users_id_idx\` ON \`categories_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`_categories_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_name\` text NOT NULL,
  	\`version_slug\` text NOT NULL,
  	\`version_parent_id\` text(36),
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_parent_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_categories_v_parent_idx\` ON \`_categories_v\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_categories_v_version_version_slug_idx\` ON \`_categories_v\` (\`version_slug\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_categories_v_version_version_parent_idx\` ON \`_categories_v\` (\`version_parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_categories_v_version_version_updated_at_idx\` ON \`_categories_v\` (\`version_updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_categories_v_version_version_created_at_idx\` ON \`_categories_v\` (\`version_created_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_categories_v_created_at_idx\` ON \`_categories_v\` (\`created_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_categories_v_updated_at_idx\` ON \`_categories_v\` (\`updated_at\`);`
  );
  await db.run(sql`CREATE TABLE \`_categories_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_categories_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_categories_v_rels_order_idx\` ON \`_categories_v_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_categories_v_rels_parent_idx\` ON \`_categories_v_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_categories_v_rels_path_idx\` ON \`_categories_v_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_categories_v_rels_users_id_idx\` ON \`_categories_v_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`styles\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`name\` text NOT NULL,
  	\`slug\` text NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `);
  await db.run(
    sql`CREATE UNIQUE INDEX \`styles_name_idx\` ON \`styles\` (\`name\`);`
  );
  await db.run(
    sql`CREATE UNIQUE INDEX \`styles_slug_idx\` ON \`styles\` (\`slug\`);`
  );
  await db.run(
    sql`CREATE INDEX \`styles_updated_at_idx\` ON \`styles\` (\`updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`styles_created_at_idx\` ON \`styles\` (\`created_at\`);`
  );
  await db.run(sql`CREATE TABLE \`styles_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`styles\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`styles_rels_order_idx\` ON \`styles_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`styles_rels_parent_idx\` ON \`styles_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`styles_rels_path_idx\` ON \`styles_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`styles_rels_users_id_idx\` ON \`styles_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`_styles_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_name\` text NOT NULL,
  	\`version_slug\` text NOT NULL,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`styles\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_styles_v_parent_idx\` ON \`_styles_v\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_styles_v_version_version_name_idx\` ON \`_styles_v\` (\`version_name\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_styles_v_version_version_slug_idx\` ON \`_styles_v\` (\`version_slug\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_styles_v_version_version_updated_at_idx\` ON \`_styles_v\` (\`version_updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_styles_v_version_version_created_at_idx\` ON \`_styles_v\` (\`version_created_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_styles_v_created_at_idx\` ON \`_styles_v\` (\`created_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_styles_v_updated_at_idx\` ON \`_styles_v\` (\`updated_at\`);`
  );
  await db.run(sql`CREATE TABLE \`_styles_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_styles_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_styles_v_rels_order_idx\` ON \`_styles_v_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_styles_v_rels_parent_idx\` ON \`_styles_v_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_styles_v_rels_path_idx\` ON \`_styles_v_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_styles_v_rels_users_id_idx\` ON \`_styles_v_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`images\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`alt\` text NOT NULL,
  	\`prefix\` text DEFAULT '',
  	\`_objectkey\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`url\` text,
  	\`thumbnail_u_r_l\` text,
  	\`filename\` text,
  	\`mime_type\` text,
  	\`filesize\` numeric,
  	\`width\` numeric,
  	\`height\` numeric,
  	\`_stored\` integer,
  	\`_transforms\` text,
  	\`original_filename\` text,
  	\`original_url\` text,
  	\`original_mime_type\` text,
  	\`original_filesize\` numeric,
  	\`original_width\` numeric,
  	\`original_height\` numeric,
  	\`original_prefix\` text,
  	\`original__objectkey\` text,
  	\`original__stored\` integer
  );
  `);
  await db.run(
    sql`CREATE INDEX \`images_updated_at_idx\` ON \`images\` (\`updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`images_created_at_idx\` ON \`images\` (\`created_at\`);`
  );
  await db.run(
    sql`CREATE UNIQUE INDEX \`images_filename_idx\` ON \`images\` (\`filename\`);`
  );
  await db.run(
    sql`CREATE INDEX \`images_original_original_filename_idx\` ON \`images\` (\`original_filename\`);`
  );
  await db.run(sql`CREATE TABLE \`images_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`images\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`images_rels_order_idx\` ON \`images_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`images_rels_parent_idx\` ON \`images_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`images_rels_path_idx\` ON \`images_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`images_rels_users_id_idx\` ON \`images_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`_images_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_alt\` text NOT NULL,
  	\`version_prefix\` text DEFAULT '',
  	\`version__objectkey\` text,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`version_url\` text,
  	\`version_thumbnail_u_r_l\` text,
  	\`version_filename\` text,
  	\`version_mime_type\` text,
  	\`version_filesize\` numeric,
  	\`version_width\` numeric,
  	\`version_height\` numeric,
  	\`version__stored\` integer,
  	\`version__transforms\` text,
  	\`version_original_filename\` text,
  	\`version_original_url\` text,
  	\`version_original_mime_type\` text,
  	\`version_original_filesize\` numeric,
  	\`version_original_width\` numeric,
  	\`version_original_height\` numeric,
  	\`version_original_prefix\` text,
  	\`version_original__objectkey\` text,
  	\`version_original__stored\` integer,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`images\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_images_v_parent_idx\` ON \`_images_v\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_images_v_version_version_updated_at_idx\` ON \`_images_v\` (\`version_updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_images_v_version_version_created_at_idx\` ON \`_images_v\` (\`version_created_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_images_v_version_version_filename_idx\` ON \`_images_v\` (\`version_filename\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_images_v_version_original_version_original_filename_idx\` ON \`_images_v\` (\`version_original_filename\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_images_v_created_at_idx\` ON \`_images_v\` (\`created_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_images_v_updated_at_idx\` ON \`_images_v\` (\`updated_at\`);`
  );
  await db.run(sql`CREATE TABLE \`_images_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_images_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_images_v_rels_order_idx\` ON \`_images_v_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_images_v_rels_parent_idx\` ON \`_images_v_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_images_v_rels_path_idx\` ON \`_images_v_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_images_v_rels_users_id_idx\` ON \`_images_v_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`videos\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`caption\` text NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`url\` text,
  	\`thumbnail_u_r_l\` text,
  	\`filename\` text,
  	\`mime_type\` text,
  	\`filesize\` numeric,
  	\`width\` numeric,
  	\`height\` numeric,
  	\`_stored\` integer,
  	\`_transforms\` text,
  	\`original_filename\` text,
  	\`original_url\` text,
  	\`original_mime_type\` text,
  	\`original_filesize\` numeric,
  	\`original_width\` numeric,
  	\`original_height\` numeric,
  	\`original_prefix\` text,
  	\`original__objectkey\` text,
  	\`original__stored\` integer
  );
  `);
  await db.run(
    sql`CREATE INDEX \`videos_updated_at_idx\` ON \`videos\` (\`updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`videos_created_at_idx\` ON \`videos\` (\`created_at\`);`
  );
  await db.run(
    sql`CREATE UNIQUE INDEX \`videos_filename_idx\` ON \`videos\` (\`filename\`);`
  );
  await db.run(
    sql`CREATE INDEX \`videos_original_original_filename_idx\` ON \`videos\` (\`original_filename\`);`
  );
  await db.run(sql`CREATE TABLE \`videos_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`videos\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`videos_rels_order_idx\` ON \`videos_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`videos_rels_parent_idx\` ON \`videos_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`videos_rels_path_idx\` ON \`videos_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`videos_rels_users_id_idx\` ON \`videos_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`_videos_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_caption\` text NOT NULL,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`version_url\` text,
  	\`version_thumbnail_u_r_l\` text,
  	\`version_filename\` text,
  	\`version_mime_type\` text,
  	\`version_filesize\` numeric,
  	\`version_width\` numeric,
  	\`version_height\` numeric,
  	\`version__stored\` integer,
  	\`version__transforms\` text,
  	\`version_original_filename\` text,
  	\`version_original_url\` text,
  	\`version_original_mime_type\` text,
  	\`version_original_filesize\` numeric,
  	\`version_original_width\` numeric,
  	\`version_original_height\` numeric,
  	\`version_original_prefix\` text,
  	\`version_original__objectkey\` text,
  	\`version_original__stored\` integer,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`videos\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_videos_v_parent_idx\` ON \`_videos_v\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_videos_v_version_version_updated_at_idx\` ON \`_videos_v\` (\`version_updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_videos_v_version_version_created_at_idx\` ON \`_videos_v\` (\`version_created_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_videos_v_version_version_filename_idx\` ON \`_videos_v\` (\`version_filename\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_videos_v_version_original_version_original_filename_idx\` ON \`_videos_v\` (\`version_original_filename\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_videos_v_created_at_idx\` ON \`_videos_v\` (\`created_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_videos_v_updated_at_idx\` ON \`_videos_v\` (\`updated_at\`);`
  );
  await db.run(sql`CREATE TABLE \`_videos_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_videos_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_videos_v_rels_order_idx\` ON \`_videos_v_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_videos_v_rels_parent_idx\` ON \`_videos_v_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_videos_v_rels_path_idx\` ON \`_videos_v_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_videos_v_rels_users_id_idx\` ON \`_videos_v_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`orders_lines\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`piece_id\` text(36) NOT NULL,
  	\`amount\` numeric NOT NULL,
  	\`base_amount\` numeric NOT NULL,
  	\`_uuid\` text,
  	FOREIGN KEY (\`piece_id\`) REFERENCES \`pieces\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`orders_lines_order_idx\` ON \`orders_lines\` (\`_order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`orders_lines_parent_id_idx\` ON \`orders_lines\` (\`_parent_id\`);`
  );
  await db.run(
    sql`CREATE UNIQUE INDEX \`orders_lines_parent_uuid_idx\` ON \`orders_lines\` (\`_parent_id\`,\`_uuid\`);`
  );
  await db.run(
    sql`CREATE INDEX \`orders_lines_piece_idx\` ON \`orders_lines\` (\`piece_id\`);`
  );
  await db.run(sql`CREATE TABLE \`orders\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`order_number\` text NOT NULL,
  	\`state\` text NOT NULL,
  	\`paid_at\` text NOT NULL,
  	\`cancellation_window_closes_at\` text NOT NULL,
  	\`email\` text NOT NULL,
  	\`account_id\` text(36),
  	\`checkout_id\` text,
  	\`currency\` text NOT NULL,
  	\`exchange_rate\` numeric NOT NULL,
  	\`shipping_zone_id\` text(36) NOT NULL,
  	\`shipping_amount\` numeric NOT NULL,
  	\`total\` numeric NOT NULL,
  	\`shipping_address_name\` text NOT NULL,
  	\`shipping_address_line1\` text NOT NULL,
  	\`shipping_address_line2\` text,
  	\`shipping_address_postal_code\` text,
  	\`shipping_address_city\` text NOT NULL,
  	\`shipping_address_region\` text,
  	\`shipping_address_country\` text NOT NULL,
  	\`shipment_carrier\` text,
  	\`shipment_tracking_number\` text,
  	\`shipment_shipped_at\` text,
  	\`shipment_delivered_at\` text,
  	\`cancellation_cancelled_at\` text,
  	\`cancellation_cancelled_by\` text,
  	\`cancellation_reason\` text,
  	\`stripe_checkout_session_id\` text,
  	\`stripe_payment_intent_id\` text,
  	\`link_token_hash\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`account_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`checkout_id\`) REFERENCES \`checkouts\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`shipping_zone_id\`) REFERENCES \`shipping_zones\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE UNIQUE INDEX \`orders_order_number_idx\` ON \`orders\` (\`order_number\`);`
  );
  await db.run(
    sql`CREATE INDEX \`orders_state_idx\` ON \`orders\` (\`state\`);`
  );
  await db.run(
    sql`CREATE INDEX \`orders_email_idx\` ON \`orders\` (\`email\`);`
  );
  await db.run(
    sql`CREATE INDEX \`orders_account_idx\` ON \`orders\` (\`account_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`orders_checkout_idx\` ON \`orders\` (\`checkout_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`orders_shipping_zone_idx\` ON \`orders\` (\`shipping_zone_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`orders_stripe_stripe_checkout_session_id_idx\` ON \`orders\` (\`stripe_checkout_session_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`orders_stripe_stripe_payment_intent_id_idx\` ON \`orders\` (\`stripe_payment_intent_id\`);`
  );
  await db.run(
    sql`CREATE UNIQUE INDEX \`orders_link_token_hash_idx\` ON \`orders\` (\`link_token_hash\`);`
  );
  await db.run(
    sql`CREATE INDEX \`orders_updated_at_idx\` ON \`orders\` (\`updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`orders_created_at_idx\` ON \`orders\` (\`created_at\`);`
  );
  await db.run(sql`CREATE TABLE \`orders_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`orders_rels_order_idx\` ON \`orders_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`orders_rels_parent_idx\` ON \`orders_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`orders_rels_path_idx\` ON \`orders_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`orders_rels_users_id_idx\` ON \`orders_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`_orders_v_version_lines\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`piece_id\` text(36) NOT NULL,
  	\`amount\` numeric NOT NULL,
  	\`base_amount\` numeric NOT NULL,
  	\`_uuid\` text,
  	FOREIGN KEY (\`piece_id\`) REFERENCES \`pieces\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_orders_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_orders_v_version_lines_order_idx\` ON \`_orders_v_version_lines\` (\`_order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_orders_v_version_lines_parent_id_idx\` ON \`_orders_v_version_lines\` (\`_parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_orders_v_version_lines_piece_idx\` ON \`_orders_v_version_lines\` (\`piece_id\`);`
  );
  await db.run(sql`CREATE TABLE \`_orders_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_order_number\` text NOT NULL,
  	\`version_state\` text NOT NULL,
  	\`version_paid_at\` text NOT NULL,
  	\`version_cancellation_window_closes_at\` text NOT NULL,
  	\`version_email\` text NOT NULL,
  	\`version_account_id\` text(36),
  	\`version_checkout_id\` text,
  	\`version_currency\` text NOT NULL,
  	\`version_exchange_rate\` numeric NOT NULL,
  	\`version_shipping_zone_id\` text(36) NOT NULL,
  	\`version_shipping_amount\` numeric NOT NULL,
  	\`version_total\` numeric NOT NULL,
  	\`version_shipping_address_name\` text NOT NULL,
  	\`version_shipping_address_line1\` text NOT NULL,
  	\`version_shipping_address_line2\` text,
  	\`version_shipping_address_postal_code\` text,
  	\`version_shipping_address_city\` text NOT NULL,
  	\`version_shipping_address_region\` text,
  	\`version_shipping_address_country\` text NOT NULL,
  	\`version_shipment_carrier\` text,
  	\`version_shipment_tracking_number\` text,
  	\`version_shipment_shipped_at\` text,
  	\`version_shipment_delivered_at\` text,
  	\`version_cancellation_cancelled_at\` text,
  	\`version_cancellation_cancelled_by\` text,
  	\`version_cancellation_reason\` text,
  	\`version_stripe_checkout_session_id\` text,
  	\`version_stripe_payment_intent_id\` text,
  	\`version_link_token_hash\` text,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_account_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_checkout_id\`) REFERENCES \`checkouts\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_shipping_zone_id\`) REFERENCES \`shipping_zones\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_orders_v_parent_idx\` ON \`_orders_v\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_orders_v_version_version_order_number_idx\` ON \`_orders_v\` (\`version_order_number\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_orders_v_version_version_state_idx\` ON \`_orders_v\` (\`version_state\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_orders_v_version_version_email_idx\` ON \`_orders_v\` (\`version_email\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_orders_v_version_version_account_idx\` ON \`_orders_v\` (\`version_account_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_orders_v_version_version_checkout_idx\` ON \`_orders_v\` (\`version_checkout_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_orders_v_version_version_shipping_zone_idx\` ON \`_orders_v\` (\`version_shipping_zone_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_orders_v_version_stripe_version_stripe_checkout_session_idx\` ON \`_orders_v\` (\`version_stripe_checkout_session_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_orders_v_version_stripe_version_stripe_payment_intent_i_idx\` ON \`_orders_v\` (\`version_stripe_payment_intent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_orders_v_version_version_link_token_hash_idx\` ON \`_orders_v\` (\`version_link_token_hash\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_orders_v_version_version_updated_at_idx\` ON \`_orders_v\` (\`version_updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_orders_v_version_version_created_at_idx\` ON \`_orders_v\` (\`version_created_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_orders_v_created_at_idx\` ON \`_orders_v\` (\`created_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_orders_v_updated_at_idx\` ON \`_orders_v\` (\`updated_at\`);`
  );
  await db.run(sql`CREATE TABLE \`_orders_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_orders_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_orders_v_rels_order_idx\` ON \`_orders_v_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_orders_v_rels_parent_idx\` ON \`_orders_v_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_orders_v_rels_path_idx\` ON \`_orders_v_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_orders_v_rels_users_id_idx\` ON \`_orders_v_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`checkouts_lines\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`piece_id\` text(36) NOT NULL,
  	\`amount\` numeric NOT NULL,
  	\`base_amount\` numeric NOT NULL,
  	\`_uuid\` text,
  	FOREIGN KEY (\`piece_id\`) REFERENCES \`pieces\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`checkouts\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`checkouts_lines_order_idx\` ON \`checkouts_lines\` (\`_order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`checkouts_lines_parent_id_idx\` ON \`checkouts_lines\` (\`_parent_id\`);`
  );
  await db.run(
    sql`CREATE UNIQUE INDEX \`checkouts_lines_parent_uuid_idx\` ON \`checkouts_lines\` (\`_parent_id\`,\`_uuid\`);`
  );
  await db.run(
    sql`CREATE INDEX \`checkouts_lines_piece_idx\` ON \`checkouts_lines\` (\`piece_id\`);`
  );
  await db.run(sql`CREATE TABLE \`checkouts\` (
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`state\` text DEFAULT 'active' NOT NULL,
  	\`hold_expires_at\` text NOT NULL,
  	\`email\` text,
  	\`account_id\` text(36),
  	\`currency\` text NOT NULL,
  	\`exchange_rate\` numeric NOT NULL,
  	\`country\` text NOT NULL,
  	\`shipping_zone_id\` text(36) NOT NULL,
  	\`shipping_amount\` numeric NOT NULL,
  	\`total\` numeric NOT NULL,
  	\`abandon_token_hash\` text,
  	\`stripe_session_id\` text,
  	\`order_id\` text(36),
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`account_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`shipping_zone_id\`) REFERENCES \`shipping_zones\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`order_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`checkouts_state_idx\` ON \`checkouts\` (\`state\`);`
  );
  await db.run(
    sql`CREATE INDEX \`checkouts_email_idx\` ON \`checkouts\` (\`email\`);`
  );
  await db.run(
    sql`CREATE INDEX \`checkouts_account_idx\` ON \`checkouts\` (\`account_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`checkouts_shipping_zone_idx\` ON \`checkouts\` (\`shipping_zone_id\`);`
  );
  await db.run(
    sql`CREATE UNIQUE INDEX \`checkouts_stripe_session_id_idx\` ON \`checkouts\` (\`stripe_session_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`checkouts_order_idx\` ON \`checkouts\` (\`order_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`checkouts_updated_at_idx\` ON \`checkouts\` (\`updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`checkouts_created_at_idx\` ON \`checkouts\` (\`created_at\`);`
  );
  await db.run(sql`CREATE TABLE \`checkouts_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`checkouts\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`checkouts_rels_order_idx\` ON \`checkouts_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`checkouts_rels_parent_idx\` ON \`checkouts_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`checkouts_rels_path_idx\` ON \`checkouts_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`checkouts_rels_users_id_idx\` ON \`checkouts_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`withdrawals_pieces\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`piece_id\` text(36) NOT NULL,
  	\`outcome\` text,
  	\`_uuid\` text,
  	FOREIGN KEY (\`piece_id\`) REFERENCES \`pieces\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`withdrawals\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`withdrawals_pieces_order_idx\` ON \`withdrawals_pieces\` (\`_order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`withdrawals_pieces_parent_id_idx\` ON \`withdrawals_pieces\` (\`_parent_id\`);`
  );
  await db.run(
    sql`CREATE UNIQUE INDEX \`withdrawals_pieces_parent_uuid_idx\` ON \`withdrawals_pieces\` (\`_parent_id\`,\`_uuid\`);`
  );
  await db.run(
    sql`CREATE INDEX \`withdrawals_pieces_piece_idx\` ON \`withdrawals_pieces\` (\`piece_id\`);`
  );
  await db.run(sql`CREATE TABLE \`withdrawals\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`order_id\` text(36) NOT NULL,
  	\`notified_at\` text NOT NULL,
  	\`received_at\` text,
  	\`deduction\` numeric,
  	\`refund_amount\` numeric,
  	\`refunded_at\` text,
  	\`note\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`order_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`withdrawals_order_idx\` ON \`withdrawals\` (\`order_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`withdrawals_updated_at_idx\` ON \`withdrawals\` (\`updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`withdrawals_created_at_idx\` ON \`withdrawals\` (\`created_at\`);`
  );
  await db.run(sql`CREATE TABLE \`withdrawals_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`withdrawals\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`withdrawals_rels_order_idx\` ON \`withdrawals_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`withdrawals_rels_parent_idx\` ON \`withdrawals_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`withdrawals_rels_path_idx\` ON \`withdrawals_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`withdrawals_rels_users_id_idx\` ON \`withdrawals_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`_withdrawals_v_version_pieces\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`piece_id\` text(36) NOT NULL,
  	\`outcome\` text,
  	\`_uuid\` text,
  	FOREIGN KEY (\`piece_id\`) REFERENCES \`pieces\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_withdrawals_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_withdrawals_v_version_pieces_order_idx\` ON \`_withdrawals_v_version_pieces\` (\`_order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_withdrawals_v_version_pieces_parent_id_idx\` ON \`_withdrawals_v_version_pieces\` (\`_parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_withdrawals_v_version_pieces_piece_idx\` ON \`_withdrawals_v_version_pieces\` (\`piece_id\`);`
  );
  await db.run(sql`CREATE TABLE \`_withdrawals_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_order_id\` text(36) NOT NULL,
  	\`version_notified_at\` text NOT NULL,
  	\`version_received_at\` text,
  	\`version_deduction\` numeric,
  	\`version_refund_amount\` numeric,
  	\`version_refunded_at\` text,
  	\`version_note\` text,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`withdrawals\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_order_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_withdrawals_v_parent_idx\` ON \`_withdrawals_v\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_withdrawals_v_version_version_order_idx\` ON \`_withdrawals_v\` (\`version_order_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_withdrawals_v_version_version_updated_at_idx\` ON \`_withdrawals_v\` (\`version_updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_withdrawals_v_version_version_created_at_idx\` ON \`_withdrawals_v\` (\`version_created_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_withdrawals_v_created_at_idx\` ON \`_withdrawals_v\` (\`created_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_withdrawals_v_updated_at_idx\` ON \`_withdrawals_v\` (\`updated_at\`);`
  );
  await db.run(sql`CREATE TABLE \`_withdrawals_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_withdrawals_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_withdrawals_v_rels_order_idx\` ON \`_withdrawals_v_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_withdrawals_v_rels_parent_idx\` ON \`_withdrawals_v_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_withdrawals_v_rels_path_idx\` ON \`_withdrawals_v_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_withdrawals_v_rels_users_id_idx\` ON \`_withdrawals_v_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`payment_events\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`event_id\` text NOT NULL,
  	\`type\` text NOT NULL,
  	\`outcome\` text,
  	\`checkout_id\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`checkout_id\`) REFERENCES \`checkouts\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE UNIQUE INDEX \`payment_events_event_id_idx\` ON \`payment_events\` (\`event_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payment_events_checkout_idx\` ON \`payment_events\` (\`checkout_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payment_events_updated_at_idx\` ON \`payment_events\` (\`updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payment_events_created_at_idx\` ON \`payment_events\` (\`created_at\`);`
  );
  await db.run(sql`CREATE TABLE \`payment_events_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payment_events\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`payment_events_rels_order_idx\` ON \`payment_events_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payment_events_rels_parent_idx\` ON \`payment_events_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payment_events_rels_path_idx\` ON \`payment_events_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payment_events_rels_users_id_idx\` ON \`payment_events_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`exchange_rates\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`currency\` text NOT NULL,
  	\`rate\` numeric NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `);
  await db.run(
    sql`CREATE UNIQUE INDEX \`exchange_rates_currency_idx\` ON \`exchange_rates\` (\`currency\`);`
  );
  await db.run(
    sql`CREATE INDEX \`exchange_rates_updated_at_idx\` ON \`exchange_rates\` (\`updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`exchange_rates_created_at_idx\` ON \`exchange_rates\` (\`created_at\`);`
  );
  await db.run(sql`CREATE TABLE \`exchange_rates_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`exchange_rates\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`exchange_rates_rels_order_idx\` ON \`exchange_rates_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`exchange_rates_rels_parent_idx\` ON \`exchange_rates_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`exchange_rates_rels_path_idx\` ON \`exchange_rates_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`exchange_rates_rels_users_id_idx\` ON \`exchange_rates_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`_exchange_rates_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_currency\` text NOT NULL,
  	\`version_rate\` numeric NOT NULL,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`exchange_rates\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_exchange_rates_v_parent_idx\` ON \`_exchange_rates_v\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_exchange_rates_v_version_version_currency_idx\` ON \`_exchange_rates_v\` (\`version_currency\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_exchange_rates_v_version_version_updated_at_idx\` ON \`_exchange_rates_v\` (\`version_updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_exchange_rates_v_version_version_created_at_idx\` ON \`_exchange_rates_v\` (\`version_created_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_exchange_rates_v_created_at_idx\` ON \`_exchange_rates_v\` (\`created_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_exchange_rates_v_updated_at_idx\` ON \`_exchange_rates_v\` (\`updated_at\`);`
  );
  await db.run(sql`CREATE TABLE \`_exchange_rates_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_exchange_rates_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_exchange_rates_v_rels_order_idx\` ON \`_exchange_rates_v_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_exchange_rates_v_rels_parent_idx\` ON \`_exchange_rates_v_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_exchange_rates_v_rels_path_idx\` ON \`_exchange_rates_v_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_exchange_rates_v_rels_users_id_idx\` ON \`_exchange_rates_v_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`shipping_zones_countries\` (
  	\`order\` integer NOT NULL,
  	\`parent_id\` text(36) NOT NULL,
  	\`value\` text,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`shipping_zones\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`shipping_zones_countries_order_idx\` ON \`shipping_zones_countries\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`shipping_zones_countries_parent_idx\` ON \`shipping_zones_countries\` (\`parent_id\`);`
  );
  await db.run(sql`CREATE TABLE \`shipping_zones\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`name\` text NOT NULL,
  	\`rest_of_world\` integer DEFAULT false,
  	\`shipping_rate\` numeric NOT NULL,
  	\`carrier\` text DEFAULT 'DHL',
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `);
  await db.run(
    sql`CREATE UNIQUE INDEX \`shipping_zones_name_idx\` ON \`shipping_zones\` (\`name\`);`
  );
  await db.run(
    sql`CREATE INDEX \`shipping_zones_updated_at_idx\` ON \`shipping_zones\` (\`updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`shipping_zones_created_at_idx\` ON \`shipping_zones\` (\`created_at\`);`
  );
  await db.run(sql`CREATE TABLE \`shipping_zones_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`shipping_zones\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`shipping_zones_rels_order_idx\` ON \`shipping_zones_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`shipping_zones_rels_parent_idx\` ON \`shipping_zones_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`shipping_zones_rels_path_idx\` ON \`shipping_zones_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`shipping_zones_rels_users_id_idx\` ON \`shipping_zones_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`_shipping_zones_v_version_countries\` (
  	\`order\` integer NOT NULL,
  	\`parent_id\` text(36) NOT NULL,
  	\`value\` text,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_shipping_zones_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_shipping_zones_v_version_countries_order_idx\` ON \`_shipping_zones_v_version_countries\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_shipping_zones_v_version_countries_parent_idx\` ON \`_shipping_zones_v_version_countries\` (\`parent_id\`);`
  );
  await db.run(sql`CREATE TABLE \`_shipping_zones_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_name\` text NOT NULL,
  	\`version_rest_of_world\` integer DEFAULT false,
  	\`version_shipping_rate\` numeric NOT NULL,
  	\`version_carrier\` text DEFAULT 'DHL',
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`shipping_zones\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_shipping_zones_v_parent_idx\` ON \`_shipping_zones_v\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_shipping_zones_v_version_version_name_idx\` ON \`_shipping_zones_v\` (\`version_name\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_shipping_zones_v_version_version_updated_at_idx\` ON \`_shipping_zones_v\` (\`version_updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_shipping_zones_v_version_version_created_at_idx\` ON \`_shipping_zones_v\` (\`version_created_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_shipping_zones_v_created_at_idx\` ON \`_shipping_zones_v\` (\`created_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_shipping_zones_v_updated_at_idx\` ON \`_shipping_zones_v\` (\`updated_at\`);`
  );
  await db.run(sql`CREATE TABLE \`_shipping_zones_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_shipping_zones_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_shipping_zones_v_rels_order_idx\` ON \`_shipping_zones_v_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_shipping_zones_v_rels_parent_idx\` ON \`_shipping_zones_v_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_shipping_zones_v_rels_path_idx\` ON \`_shipping_zones_v_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_shipping_zones_v_rels_users_id_idx\` ON \`_shipping_zones_v_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`drop_reminders\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`email\` text NOT NULL,
  	\`drop_id\` text(36) NOT NULL,
  	\`consented_at\` text NOT NULL,
  	\`sent_at\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`drop_id\`) REFERENCES \`drops\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`drop_reminders_email_idx\` ON \`drop_reminders\` (\`email\`);`
  );
  await db.run(
    sql`CREATE INDEX \`drop_reminders_drop_idx\` ON \`drop_reminders\` (\`drop_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`drop_reminders_updated_at_idx\` ON \`drop_reminders\` (\`updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`drop_reminders_created_at_idx\` ON \`drop_reminders\` (\`created_at\`);`
  );
  await db.run(
    sql`CREATE UNIQUE INDEX \`email_drop_idx\` ON \`drop_reminders\` (\`email\`,\`drop_id\`);`
  );
  await db.run(sql`CREATE TABLE \`drop_reminders_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`drop_reminders\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`drop_reminders_rels_order_idx\` ON \`drop_reminders_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`drop_reminders_rels_parent_idx\` ON \`drop_reminders_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`drop_reminders_rels_path_idx\` ON \`drop_reminders_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`drop_reminders_rels_users_id_idx\` ON \`drop_reminders_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`_drop_reminders_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_email\` text NOT NULL,
  	\`version_drop_id\` text(36) NOT NULL,
  	\`version_consented_at\` text NOT NULL,
  	\`version_sent_at\` text,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`drop_reminders\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_drop_id\`) REFERENCES \`drops\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_drop_reminders_v_parent_idx\` ON \`_drop_reminders_v\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_drop_reminders_v_version_version_email_idx\` ON \`_drop_reminders_v\` (\`version_email\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_drop_reminders_v_version_version_drop_idx\` ON \`_drop_reminders_v\` (\`version_drop_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_drop_reminders_v_version_version_updated_at_idx\` ON \`_drop_reminders_v\` (\`version_updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_drop_reminders_v_version_version_created_at_idx\` ON \`_drop_reminders_v\` (\`version_created_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_drop_reminders_v_created_at_idx\` ON \`_drop_reminders_v\` (\`created_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_drop_reminders_v_updated_at_idx\` ON \`_drop_reminders_v\` (\`updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`version_email_version_drop_idx\` ON \`_drop_reminders_v\` (\`version_email\`,\`version_drop_id\`);`
  );
  await db.run(sql`CREATE TABLE \`_drop_reminders_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_drop_reminders_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`_drop_reminders_v_rels_order_idx\` ON \`_drop_reminders_v_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_drop_reminders_v_rels_parent_idx\` ON \`_drop_reminders_v_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_drop_reminders_v_rels_path_idx\` ON \`_drop_reminders_v_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`_drop_reminders_v_rels_users_id_idx\` ON \`_drop_reminders_v_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`users\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`name\` text NOT NULL,
  	\`email\` text NOT NULL,
  	\`email_verified\` integer DEFAULT false NOT NULL,
  	\`image\` text,
  	\`role\` text DEFAULT 'customer' NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `);
  await db.run(
    sql`CREATE UNIQUE INDEX \`users_email_idx\` ON \`users\` (\`email\`);`
  );
  await db.run(
    sql`CREATE INDEX \`users_updated_at_idx\` ON \`users\` (\`updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`users_created_at_idx\` ON \`users\` (\`created_at\`);`
  );
  await db.run(sql`CREATE TABLE \`users_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`users_rels_order_idx\` ON \`users_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`users_rels_parent_idx\` ON \`users_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`users_rels_path_idx\` ON \`users_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`users_rels_users_id_idx\` ON \`users_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`sessions\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`user_id\` text(36) NOT NULL,
  	\`token\` text NOT NULL,
  	\`expires_at\` text NOT NULL,
  	\`ip_address\` text,
  	\`user_agent\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`sessions_user_idx\` ON \`sessions\` (\`user_id\`);`
  );
  await db.run(
    sql`CREATE UNIQUE INDEX \`sessions_token_idx\` ON \`sessions\` (\`token\`);`
  );
  await db.run(
    sql`CREATE INDEX \`sessions_updated_at_idx\` ON \`sessions\` (\`updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`sessions_created_at_idx\` ON \`sessions\` (\`created_at\`);`
  );
  await db.run(sql`CREATE TABLE \`accounts\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`user_id\` text(36) NOT NULL,
  	\`account_id\` text NOT NULL,
  	\`provider_id\` text NOT NULL,
  	\`scope\` text,
  	\`password\` text,
  	\`access_token\` text,
  	\`refresh_token\` text,
  	\`id_token\` text,
  	\`access_token_expires_at\` text,
  	\`refresh_token_expires_at\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `);
  await db.run(
    sql`CREATE INDEX \`accounts_user_idx\` ON \`accounts\` (\`user_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`accounts_updated_at_idx\` ON \`accounts\` (\`updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`accounts_created_at_idx\` ON \`accounts\` (\`created_at\`);`
  );
  await db.run(sql`CREATE TABLE \`verifications\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`identifier\` text NOT NULL,
  	\`value\` text NOT NULL,
  	\`expires_at\` text NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `);
  await db.run(
    sql`CREATE INDEX \`verifications_identifier_idx\` ON \`verifications\` (\`identifier\`);`
  );
  await db.run(
    sql`CREATE INDEX \`verifications_updated_at_idx\` ON \`verifications\` (\`updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`verifications_created_at_idx\` ON \`verifications\` (\`created_at\`);`
  );
  await db.run(sql`CREATE TABLE \`payload_kv\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`key\` text NOT NULL,
  	\`data\` text NOT NULL
  );
  `);
  await db.run(
    sql`CREATE UNIQUE INDEX \`payload_kv_key_idx\` ON \`payload_kv\` (\`key\`);`
  );
  await db.run(sql`CREATE TABLE \`payload_locked_documents\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`global_slug\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `);
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_global_slug_idx\` ON \`payload_locked_documents\` (\`global_slug\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_updated_at_idx\` ON \`payload_locked_documents\` (\`updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_created_at_idx\` ON \`payload_locked_documents\` (\`created_at\`);`
  );
  await db.run(sql`CREATE TABLE \`payload_locked_documents_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`pieces_id\` text(36),
  	\`drops_id\` text(36),
  	\`brands_id\` text(36),
  	\`categories_id\` text(36),
  	\`styles_id\` text(36),
  	\`images_id\` text(36),
  	\`videos_id\` text(36),
  	\`orders_id\` text(36),
  	\`checkouts_id\` text,
  	\`withdrawals_id\` text(36),
  	\`payment_events_id\` text(36),
  	\`exchange_rates_id\` text(36),
  	\`shipping_zones_id\` text(36),
  	\`drop_reminders_id\` text(36),
  	\`users_id\` text(36),
  	\`sessions_id\` text(36),
  	\`accounts_id\` text(36),
  	\`verifications_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_locked_documents\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`pieces_id\`) REFERENCES \`pieces\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`drops_id\`) REFERENCES \`drops\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`brands_id\`) REFERENCES \`brands\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`categories_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`styles_id\`) REFERENCES \`styles\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`images_id\`) REFERENCES \`images\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`videos_id\`) REFERENCES \`videos\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`orders_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`checkouts_id\`) REFERENCES \`checkouts\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`withdrawals_id\`) REFERENCES \`withdrawals\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`payment_events_id\`) REFERENCES \`payment_events\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`exchange_rates_id\`) REFERENCES \`exchange_rates\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`shipping_zones_id\`) REFERENCES \`shipping_zones\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`drop_reminders_id\`) REFERENCES \`drop_reminders\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`sessions_id\`) REFERENCES \`sessions\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`accounts_id\`) REFERENCES \`accounts\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`verifications_id\`) REFERENCES \`verifications\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_order_idx\` ON \`payload_locked_documents_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_parent_idx\` ON \`payload_locked_documents_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_path_idx\` ON \`payload_locked_documents_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_pieces_id_idx\` ON \`payload_locked_documents_rels\` (\`pieces_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_drops_id_idx\` ON \`payload_locked_documents_rels\` (\`drops_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_brands_id_idx\` ON \`payload_locked_documents_rels\` (\`brands_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_categories_id_idx\` ON \`payload_locked_documents_rels\` (\`categories_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_styles_id_idx\` ON \`payload_locked_documents_rels\` (\`styles_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_images_id_idx\` ON \`payload_locked_documents_rels\` (\`images_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_videos_id_idx\` ON \`payload_locked_documents_rels\` (\`videos_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_orders_id_idx\` ON \`payload_locked_documents_rels\` (\`orders_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_checkouts_id_idx\` ON \`payload_locked_documents_rels\` (\`checkouts_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_withdrawals_id_idx\` ON \`payload_locked_documents_rels\` (\`withdrawals_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_payment_events_id_idx\` ON \`payload_locked_documents_rels\` (\`payment_events_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_exchange_rates_id_idx\` ON \`payload_locked_documents_rels\` (\`exchange_rates_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_shipping_zones_id_idx\` ON \`payload_locked_documents_rels\` (\`shipping_zones_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_drop_reminders_id_idx\` ON \`payload_locked_documents_rels\` (\`drop_reminders_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_users_id_idx\` ON \`payload_locked_documents_rels\` (\`users_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_sessions_id_idx\` ON \`payload_locked_documents_rels\` (\`sessions_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_accounts_id_idx\` ON \`payload_locked_documents_rels\` (\`accounts_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_locked_documents_rels_verifications_id_idx\` ON \`payload_locked_documents_rels\` (\`verifications_id\`);`
  );
  await db.run(sql`CREATE TABLE \`payload_preferences\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`key\` text,
  	\`value\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `);
  await db.run(
    sql`CREATE INDEX \`payload_preferences_key_idx\` ON \`payload_preferences\` (\`key\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_preferences_updated_at_idx\` ON \`payload_preferences\` (\`updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_preferences_created_at_idx\` ON \`payload_preferences\` (\`created_at\`);`
  );
  await db.run(sql`CREATE TABLE \`payload_preferences_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_preferences\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`payload_preferences_rels_order_idx\` ON \`payload_preferences_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_preferences_rels_parent_idx\` ON \`payload_preferences_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_preferences_rels_path_idx\` ON \`payload_preferences_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_preferences_rels_users_id_idx\` ON \`payload_preferences_rels\` (\`users_id\`);`
  );
  await db.run(sql`CREATE TABLE \`payload_migrations\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`name\` text,
  	\`batch\` numeric,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `);
  await db.run(
    sql`CREATE INDEX \`payload_migrations_updated_at_idx\` ON \`payload_migrations\` (\`updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_migrations_created_at_idx\` ON \`payload_migrations\` (\`created_at\`);`
  );
  await db.run(sql`CREATE TABLE \`payload_llm_instructions\` (
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`entity_slug\` text NOT NULL,
  	\`entity_type\` text NOT NULL,
  	\`additional_instructions\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `);
  await db.run(
    sql`CREATE INDEX \`payload_llm_instructions_entity_slug_idx\` ON \`payload_llm_instructions\` (\`entity_slug\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_llm_instructions_updated_at_idx\` ON \`payload_llm_instructions\` (\`updated_at\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_llm_instructions_created_at_idx\` ON \`payload_llm_instructions\` (\`created_at\`);`
  );
  await db.run(sql`CREATE TABLE \`payload_llm_instructions_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_llm_instructions\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `);
  await db.run(
    sql`CREATE INDEX \`payload_llm_instructions_rels_order_idx\` ON \`payload_llm_instructions_rels\` (\`order\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_llm_instructions_rels_parent_idx\` ON \`payload_llm_instructions_rels\` (\`parent_id\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_llm_instructions_rels_path_idx\` ON \`payload_llm_instructions_rels\` (\`path\`);`
  );
  await db.run(
    sql`CREATE INDEX \`payload_llm_instructions_rels_users_id_idx\` ON \`payload_llm_instructions_rels\` (\`users_id\`);`
  );
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`pieces_measurements\`;`);
  await db.run(sql`DROP TABLE \`pieces_price_history\`;`);
  await db.run(sql`DROP TABLE \`pieces\`;`);
  await db.run(sql`DROP TABLE \`pieces_rels\`;`);
  await db.run(sql`DROP TABLE \`_pieces_v_version_measurements\`;`);
  await db.run(sql`DROP TABLE \`_pieces_v_version_price_history\`;`);
  await db.run(sql`DROP TABLE \`_pieces_v\`;`);
  await db.run(sql`DROP TABLE \`_pieces_v_rels\`;`);
  await db.run(sql`DROP TABLE \`drops\`;`);
  await db.run(sql`DROP TABLE \`drops_rels\`;`);
  await db.run(sql`DROP TABLE \`_drops_v\`;`);
  await db.run(sql`DROP TABLE \`_drops_v_rels\`;`);
  await db.run(sql`DROP TABLE \`brands\`;`);
  await db.run(sql`DROP TABLE \`brands_rels\`;`);
  await db.run(sql`DROP TABLE \`_brands_v\`;`);
  await db.run(sql`DROP TABLE \`_brands_v_rels\`;`);
  await db.run(sql`DROP TABLE \`categories\`;`);
  await db.run(sql`DROP TABLE \`categories_rels\`;`);
  await db.run(sql`DROP TABLE \`_categories_v\`;`);
  await db.run(sql`DROP TABLE \`_categories_v_rels\`;`);
  await db.run(sql`DROP TABLE \`styles\`;`);
  await db.run(sql`DROP TABLE \`styles_rels\`;`);
  await db.run(sql`DROP TABLE \`_styles_v\`;`);
  await db.run(sql`DROP TABLE \`_styles_v_rels\`;`);
  await db.run(sql`DROP TABLE \`images\`;`);
  await db.run(sql`DROP TABLE \`images_rels\`;`);
  await db.run(sql`DROP TABLE \`_images_v\`;`);
  await db.run(sql`DROP TABLE \`_images_v_rels\`;`);
  await db.run(sql`DROP TABLE \`videos\`;`);
  await db.run(sql`DROP TABLE \`videos_rels\`;`);
  await db.run(sql`DROP TABLE \`_videos_v\`;`);
  await db.run(sql`DROP TABLE \`_videos_v_rels\`;`);
  await db.run(sql`DROP TABLE \`orders_lines\`;`);
  await db.run(sql`DROP TABLE \`orders\`;`);
  await db.run(sql`DROP TABLE \`orders_rels\`;`);
  await db.run(sql`DROP TABLE \`_orders_v_version_lines\`;`);
  await db.run(sql`DROP TABLE \`_orders_v\`;`);
  await db.run(sql`DROP TABLE \`_orders_v_rels\`;`);
  await db.run(sql`DROP TABLE \`checkouts_lines\`;`);
  await db.run(sql`DROP TABLE \`checkouts\`;`);
  await db.run(sql`DROP TABLE \`checkouts_rels\`;`);
  await db.run(sql`DROP TABLE \`withdrawals_pieces\`;`);
  await db.run(sql`DROP TABLE \`withdrawals\`;`);
  await db.run(sql`DROP TABLE \`withdrawals_rels\`;`);
  await db.run(sql`DROP TABLE \`_withdrawals_v_version_pieces\`;`);
  await db.run(sql`DROP TABLE \`_withdrawals_v\`;`);
  await db.run(sql`DROP TABLE \`_withdrawals_v_rels\`;`);
  await db.run(sql`DROP TABLE \`payment_events\`;`);
  await db.run(sql`DROP TABLE \`payment_events_rels\`;`);
  await db.run(sql`DROP TABLE \`exchange_rates\`;`);
  await db.run(sql`DROP TABLE \`exchange_rates_rels\`;`);
  await db.run(sql`DROP TABLE \`_exchange_rates_v\`;`);
  await db.run(sql`DROP TABLE \`_exchange_rates_v_rels\`;`);
  await db.run(sql`DROP TABLE \`shipping_zones_countries\`;`);
  await db.run(sql`DROP TABLE \`shipping_zones\`;`);
  await db.run(sql`DROP TABLE \`shipping_zones_rels\`;`);
  await db.run(sql`DROP TABLE \`_shipping_zones_v_version_countries\`;`);
  await db.run(sql`DROP TABLE \`_shipping_zones_v\`;`);
  await db.run(sql`DROP TABLE \`_shipping_zones_v_rels\`;`);
  await db.run(sql`DROP TABLE \`drop_reminders\`;`);
  await db.run(sql`DROP TABLE \`drop_reminders_rels\`;`);
  await db.run(sql`DROP TABLE \`_drop_reminders_v\`;`);
  await db.run(sql`DROP TABLE \`_drop_reminders_v_rels\`;`);
  await db.run(sql`DROP TABLE \`users\`;`);
  await db.run(sql`DROP TABLE \`users_rels\`;`);
  await db.run(sql`DROP TABLE \`sessions\`;`);
  await db.run(sql`DROP TABLE \`accounts\`;`);
  await db.run(sql`DROP TABLE \`verifications\`;`);
  await db.run(sql`DROP TABLE \`payload_kv\`;`);
  await db.run(sql`DROP TABLE \`payload_locked_documents\`;`);
  await db.run(sql`DROP TABLE \`payload_locked_documents_rels\`;`);
  await db.run(sql`DROP TABLE \`payload_preferences\`;`);
  await db.run(sql`DROP TABLE \`payload_preferences_rels\`;`);
  await db.run(sql`DROP TABLE \`payload_migrations\`;`);
  await db.run(sql`DROP TABLE \`payload_llm_instructions\`;`);
  await db.run(sql`DROP TABLE \`payload_llm_instructions_rels\`;`);
}
