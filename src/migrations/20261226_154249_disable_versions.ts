import type { MigrateUpArgs, MigrateDownArgs } from "@payloadcms/db-d1-sqlite";
import { sql } from "@payloadcms/db-d1-sqlite";

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`_pieces_v_version_measurements\`;`)
  await db.run(sql`DROP TABLE \`_pieces_v_version_price_history\`;`)
  await db.run(sql`DROP TABLE \`_pieces_v\`;`)
  await db.run(sql`DROP TABLE \`_pieces_v_rels\`;`)
  await db.run(sql`DROP TABLE \`_drops_v\`;`)
  await db.run(sql`DROP TABLE \`_drops_v_rels\`;`)
  await db.run(sql`DROP TABLE \`_brands_v\`;`)
  await db.run(sql`DROP TABLE \`_brands_v_rels\`;`)
  await db.run(sql`DROP TABLE \`_categories_v\`;`)
  await db.run(sql`DROP TABLE \`_categories_v_rels\`;`)
  await db.run(sql`DROP TABLE \`_styles_v\`;`)
  await db.run(sql`DROP TABLE \`_styles_v_rels\`;`)
  await db.run(sql`DROP TABLE \`_images_v\`;`)
  await db.run(sql`DROP TABLE \`_images_v_rels\`;`)
  await db.run(sql`DROP TABLE \`_videos_v\`;`)
  await db.run(sql`DROP TABLE \`_videos_v_rels\`;`)
  await db.run(sql`DROP TABLE \`_orders_v_version_lines\`;`)
  await db.run(sql`DROP TABLE \`_orders_v\`;`)
  await db.run(sql`DROP TABLE \`_orders_v_rels\`;`)
  await db.run(sql`DROP TABLE \`_shipments_v\`;`)
  await db.run(sql`DROP TABLE \`_shipments_v_rels\`;`)
  await db.run(sql`DROP TABLE \`_withdrawals_v_version_pieces\`;`)
  await db.run(sql`DROP TABLE \`_withdrawals_v\`;`)
  await db.run(sql`DROP TABLE \`_withdrawals_v_rels\`;`)
  await db.run(sql`DROP TABLE \`_exchange_rates_v\`;`)
  await db.run(sql`DROP TABLE \`_exchange_rates_v_rels\`;`)
  await db.run(sql`DROP TABLE \`_shipping_zones_v_version_countries\`;`)
  await db.run(sql`DROP TABLE \`_shipping_zones_v\`;`)
  await db.run(sql`DROP TABLE \`_shipping_zones_v_rels\`;`)
  await db.run(sql`DROP TABLE \`_drop_reminders_v\`;`)
  await db.run(sql`DROP TABLE \`_drop_reminders_v_rels\`;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`_pieces_v_version_measurements\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`name\` text NOT NULL,
  	\`cm\` numeric NOT NULL,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_pieces_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_pieces_v_version_measurements_order_idx\` ON \`_pieces_v_version_measurements\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_pieces_v_version_measurements_parent_id_idx\` ON \`_pieces_v_version_measurements\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_pieces_v_version_price_history\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`price\` numeric NOT NULL,
  	\`from\` text NOT NULL,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`_pieces_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_pieces_v_version_price_history_order_idx\` ON \`_pieces_v_version_price_history\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_pieces_v_version_price_history_parent_id_idx\` ON \`_pieces_v_version_price_history\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`_pieces_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_state\` text DEFAULT 'draft' NOT NULL,
  	\`version_held_by_checkout\` text,
  	\`version_slug\` text NOT NULL,
  	\`version_title\` text NOT NULL,
  	\`version_description\` text,
  	\`version_category_id\` text(36) NOT NULL,
  	\`version_drop_id\` text(36),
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
  	FOREIGN KEY (\`version_category_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_drop_id\`) REFERENCES \`drops\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_pieces_v_parent_idx\` ON \`_pieces_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_pieces_v_version_version_state_idx\` ON \`_pieces_v\` (\`version_state\`);`)
  await db.run(sql`CREATE INDEX \`_pieces_v_version_version_slug_idx\` ON \`_pieces_v\` (\`version_slug\`);`)
  await db.run(sql`CREATE INDEX \`_pieces_v_version_version_category_idx\` ON \`_pieces_v\` (\`version_category_id\`);`)
  await db.run(sql`CREATE INDEX \`_pieces_v_version_version_drop_idx\` ON \`_pieces_v\` (\`version_drop_id\`);`)
  await db.run(sql`CREATE INDEX \`_pieces_v_version_version_updated_at_idx\` ON \`_pieces_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_pieces_v_version_version_created_at_idx\` ON \`_pieces_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_pieces_v_created_at_idx\` ON \`_pieces_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_pieces_v_updated_at_idx\` ON \`_pieces_v\` (\`updated_at\`);`)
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
  `)
  await db.run(sql`CREATE INDEX \`_pieces_v_rels_order_idx\` ON \`_pieces_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_pieces_v_rels_parent_idx\` ON \`_pieces_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_pieces_v_rels_path_idx\` ON \`_pieces_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_pieces_v_rels_images_id_idx\` ON \`_pieces_v_rels\` (\`images_id\`);`)
  await db.run(sql`CREATE INDEX \`_pieces_v_rels_brands_id_idx\` ON \`_pieces_v_rels\` (\`brands_id\`);`)
  await db.run(sql`CREATE INDEX \`_pieces_v_rels_styles_id_idx\` ON \`_pieces_v_rels\` (\`styles_id\`);`)
  await db.run(sql`CREATE INDEX \`_pieces_v_rels_users_id_idx\` ON \`_pieces_v_rels\` (\`users_id\`);`)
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
  `)
  await db.run(sql`CREATE INDEX \`_drops_v_parent_idx\` ON \`_drops_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_drops_v_version_version_slug_idx\` ON \`_drops_v\` (\`version_slug\`);`)
  await db.run(sql`CREATE INDEX \`_drops_v_version_version_updated_at_idx\` ON \`_drops_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_drops_v_version_version_created_at_idx\` ON \`_drops_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_drops_v_created_at_idx\` ON \`_drops_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_drops_v_updated_at_idx\` ON \`_drops_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_drops_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_drops_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_drops_v_rels_order_idx\` ON \`_drops_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_drops_v_rels_parent_idx\` ON \`_drops_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_drops_v_rels_path_idx\` ON \`_drops_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_drops_v_rels_users_id_idx\` ON \`_drops_v_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`_brands_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_name\` text NOT NULL,
  	\`version_image_id\` text(36),
  	\`version_description\` text NOT NULL,
  	\`version_slug\` text NOT NULL,
  	\`version_website\` text,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`brands\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_image_id\`) REFERENCES \`images\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_brands_v_parent_idx\` ON \`_brands_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_brands_v_version_version_name_idx\` ON \`_brands_v\` (\`version_name\`);`)
  await db.run(sql`CREATE INDEX \`_brands_v_version_version_image_idx\` ON \`_brands_v\` (\`version_image_id\`);`)
  await db.run(sql`CREATE INDEX \`_brands_v_version_version_slug_idx\` ON \`_brands_v\` (\`version_slug\`);`)
  await db.run(sql`CREATE INDEX \`_brands_v_version_version_updated_at_idx\` ON \`_brands_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_brands_v_version_version_created_at_idx\` ON \`_brands_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_brands_v_created_at_idx\` ON \`_brands_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_brands_v_updated_at_idx\` ON \`_brands_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_brands_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_brands_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_brands_v_rels_order_idx\` ON \`_brands_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_brands_v_rels_parent_idx\` ON \`_brands_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_brands_v_rels_path_idx\` ON \`_brands_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_brands_v_rels_users_id_idx\` ON \`_brands_v_rels\` (\`users_id\`);`)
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
  `)
  await db.run(sql`CREATE INDEX \`_categories_v_parent_idx\` ON \`_categories_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_categories_v_version_version_slug_idx\` ON \`_categories_v\` (\`version_slug\`);`)
  await db.run(sql`CREATE INDEX \`_categories_v_version_version_parent_idx\` ON \`_categories_v\` (\`version_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_categories_v_version_version_updated_at_idx\` ON \`_categories_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_categories_v_version_version_created_at_idx\` ON \`_categories_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_categories_v_created_at_idx\` ON \`_categories_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_categories_v_updated_at_idx\` ON \`_categories_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_categories_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_categories_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_categories_v_rels_order_idx\` ON \`_categories_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_categories_v_rels_parent_idx\` ON \`_categories_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_categories_v_rels_path_idx\` ON \`_categories_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_categories_v_rels_users_id_idx\` ON \`_categories_v_rels\` (\`users_id\`);`)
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
  `)
  await db.run(sql`CREATE INDEX \`_styles_v_parent_idx\` ON \`_styles_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_styles_v_version_version_name_idx\` ON \`_styles_v\` (\`version_name\`);`)
  await db.run(sql`CREATE INDEX \`_styles_v_version_version_slug_idx\` ON \`_styles_v\` (\`version_slug\`);`)
  await db.run(sql`CREATE INDEX \`_styles_v_version_version_updated_at_idx\` ON \`_styles_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_styles_v_version_version_created_at_idx\` ON \`_styles_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_styles_v_created_at_idx\` ON \`_styles_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_styles_v_updated_at_idx\` ON \`_styles_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_styles_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_styles_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_styles_v_rels_order_idx\` ON \`_styles_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_styles_v_rels_parent_idx\` ON \`_styles_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_styles_v_rels_path_idx\` ON \`_styles_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_styles_v_rels_users_id_idx\` ON \`_styles_v_rels\` (\`users_id\`);`)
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
  `)
  await db.run(sql`CREATE INDEX \`_images_v_parent_idx\` ON \`_images_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_images_v_version_version_updated_at_idx\` ON \`_images_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_images_v_version_version_created_at_idx\` ON \`_images_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_images_v_version_version_filename_idx\` ON \`_images_v\` (\`version_filename\`);`)
  await db.run(sql`CREATE INDEX \`_images_v_version_original_version_original_filename_idx\` ON \`_images_v\` (\`version_original_filename\`);`)
  await db.run(sql`CREATE INDEX \`_images_v_created_at_idx\` ON \`_images_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_images_v_updated_at_idx\` ON \`_images_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_images_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_images_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_images_v_rels_order_idx\` ON \`_images_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_images_v_rels_parent_idx\` ON \`_images_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_images_v_rels_path_idx\` ON \`_images_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_images_v_rels_users_id_idx\` ON \`_images_v_rels\` (\`users_id\`);`)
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
  `)
  await db.run(sql`CREATE INDEX \`_videos_v_parent_idx\` ON \`_videos_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_videos_v_version_version_updated_at_idx\` ON \`_videos_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_videos_v_version_version_created_at_idx\` ON \`_videos_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_videos_v_version_version_filename_idx\` ON \`_videos_v\` (\`version_filename\`);`)
  await db.run(sql`CREATE INDEX \`_videos_v_version_original_version_original_filename_idx\` ON \`_videos_v\` (\`version_original_filename\`);`)
  await db.run(sql`CREATE INDEX \`_videos_v_created_at_idx\` ON \`_videos_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_videos_v_updated_at_idx\` ON \`_videos_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_videos_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_videos_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_videos_v_rels_order_idx\` ON \`_videos_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_videos_v_rels_parent_idx\` ON \`_videos_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_videos_v_rels_path_idx\` ON \`_videos_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_videos_v_rels_users_id_idx\` ON \`_videos_v_rels\` (\`users_id\`);`)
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
  `)
  await db.run(sql`CREATE INDEX \`_orders_v_version_lines_order_idx\` ON \`_orders_v_version_lines\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_orders_v_version_lines_parent_id_idx\` ON \`_orders_v_version_lines\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_orders_v_version_lines_piece_idx\` ON \`_orders_v_version_lines\` (\`piece_id\`);`)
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
  	\`version_cancellation_cancelled_at\` text,
  	\`version_cancellation_cancelled_by\` text,
  	\`version_cancellation_reason\` text,
  	\`version_cancellation_refunded_at\` text,
  	\`version_cancellation_completed_at\` text,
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
  `)
  await db.run(sql`CREATE INDEX \`_orders_v_parent_idx\` ON \`_orders_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_orders_v_version_version_order_number_idx\` ON \`_orders_v\` (\`version_order_number\`);`)
  await db.run(sql`CREATE INDEX \`_orders_v_version_version_state_idx\` ON \`_orders_v\` (\`version_state\`);`)
  await db.run(sql`CREATE INDEX \`_orders_v_version_version_email_idx\` ON \`_orders_v\` (\`version_email\`);`)
  await db.run(sql`CREATE INDEX \`_orders_v_version_version_account_idx\` ON \`_orders_v\` (\`version_account_id\`);`)
  await db.run(sql`CREATE INDEX \`_orders_v_version_version_checkout_idx\` ON \`_orders_v\` (\`version_checkout_id\`);`)
  await db.run(sql`CREATE INDEX \`_orders_v_version_version_shipping_zone_idx\` ON \`_orders_v\` (\`version_shipping_zone_id\`);`)
  await db.run(sql`CREATE INDEX \`_orders_v_version_stripe_version_stripe_checkout_session_idx\` ON \`_orders_v\` (\`version_stripe_checkout_session_id\`);`)
  await db.run(sql`CREATE INDEX \`_orders_v_version_stripe_version_stripe_payment_intent_i_idx\` ON \`_orders_v\` (\`version_stripe_payment_intent_id\`);`)
  await db.run(sql`CREATE INDEX \`_orders_v_version_version_link_token_hash_idx\` ON \`_orders_v\` (\`version_link_token_hash\`);`)
  await db.run(sql`CREATE INDEX \`_orders_v_version_version_updated_at_idx\` ON \`_orders_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_orders_v_version_version_created_at_idx\` ON \`_orders_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_orders_v_created_at_idx\` ON \`_orders_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_orders_v_updated_at_idx\` ON \`_orders_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_orders_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`pieces_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_orders_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`pieces_id\`) REFERENCES \`pieces\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_orders_v_rels_order_idx\` ON \`_orders_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_orders_v_rels_parent_idx\` ON \`_orders_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_orders_v_rels_path_idx\` ON \`_orders_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_orders_v_rels_pieces_id_idx\` ON \`_orders_v_rels\` (\`pieces_id\`);`)
  await db.run(sql`CREATE INDEX \`_orders_v_rels_users_id_idx\` ON \`_orders_v_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`_shipments_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_order_id\` text(36) NOT NULL,
  	\`version_carrier\` text DEFAULT 'DHL' NOT NULL,
  	\`version_tracking_number\` text NOT NULL,
  	\`version_sent_at\` text,
  	\`version_delivered_at\` text,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`shipments\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_order_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_shipments_v_parent_idx\` ON \`_shipments_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_shipments_v_version_version_order_idx\` ON \`_shipments_v\` (\`version_order_id\`);`)
  await db.run(sql`CREATE INDEX \`_shipments_v_version_version_updated_at_idx\` ON \`_shipments_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_shipments_v_version_version_created_at_idx\` ON \`_shipments_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_shipments_v_created_at_idx\` ON \`_shipments_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_shipments_v_updated_at_idx\` ON \`_shipments_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_shipments_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`pieces_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_shipments_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`pieces_id\`) REFERENCES \`pieces\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_shipments_v_rels_order_idx\` ON \`_shipments_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_shipments_v_rels_parent_idx\` ON \`_shipments_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_shipments_v_rels_path_idx\` ON \`_shipments_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_shipments_v_rels_pieces_id_idx\` ON \`_shipments_v_rels\` (\`pieces_id\`);`)
  await db.run(sql`CREATE INDEX \`_shipments_v_rels_users_id_idx\` ON \`_shipments_v_rels\` (\`users_id\`);`)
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
  `)
  await db.run(sql`CREATE INDEX \`_withdrawals_v_version_pieces_order_idx\` ON \`_withdrawals_v_version_pieces\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`_withdrawals_v_version_pieces_parent_id_idx\` ON \`_withdrawals_v_version_pieces\` (\`_parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_withdrawals_v_version_pieces_piece_idx\` ON \`_withdrawals_v_version_pieces\` (\`piece_id\`);`)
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
  `)
  await db.run(sql`CREATE INDEX \`_withdrawals_v_parent_idx\` ON \`_withdrawals_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_withdrawals_v_version_version_order_idx\` ON \`_withdrawals_v\` (\`version_order_id\`);`)
  await db.run(sql`CREATE INDEX \`_withdrawals_v_version_version_updated_at_idx\` ON \`_withdrawals_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_withdrawals_v_version_version_created_at_idx\` ON \`_withdrawals_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_withdrawals_v_created_at_idx\` ON \`_withdrawals_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_withdrawals_v_updated_at_idx\` ON \`_withdrawals_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_withdrawals_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_withdrawals_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_withdrawals_v_rels_order_idx\` ON \`_withdrawals_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_withdrawals_v_rels_parent_idx\` ON \`_withdrawals_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_withdrawals_v_rels_path_idx\` ON \`_withdrawals_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_withdrawals_v_rels_users_id_idx\` ON \`_withdrawals_v_rels\` (\`users_id\`);`)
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
  `)
  await db.run(sql`CREATE INDEX \`_exchange_rates_v_parent_idx\` ON \`_exchange_rates_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_exchange_rates_v_version_version_currency_idx\` ON \`_exchange_rates_v\` (\`version_currency\`);`)
  await db.run(sql`CREATE INDEX \`_exchange_rates_v_version_version_updated_at_idx\` ON \`_exchange_rates_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_exchange_rates_v_version_version_created_at_idx\` ON \`_exchange_rates_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_exchange_rates_v_created_at_idx\` ON \`_exchange_rates_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_exchange_rates_v_updated_at_idx\` ON \`_exchange_rates_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_exchange_rates_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_exchange_rates_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_exchange_rates_v_rels_order_idx\` ON \`_exchange_rates_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_exchange_rates_v_rels_parent_idx\` ON \`_exchange_rates_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_exchange_rates_v_rels_path_idx\` ON \`_exchange_rates_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_exchange_rates_v_rels_users_id_idx\` ON \`_exchange_rates_v_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`_shipping_zones_v_version_countries\` (
  	\`order\` integer NOT NULL,
  	\`parent_id\` text(36) NOT NULL,
  	\`value\` text,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_shipping_zones_v\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_shipping_zones_v_version_countries_order_idx\` ON \`_shipping_zones_v_version_countries\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_shipping_zones_v_version_countries_parent_idx\` ON \`_shipping_zones_v_version_countries\` (\`parent_id\`);`)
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
  `)
  await db.run(sql`CREATE INDEX \`_shipping_zones_v_parent_idx\` ON \`_shipping_zones_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_shipping_zones_v_version_version_name_idx\` ON \`_shipping_zones_v\` (\`version_name\`);`)
  await db.run(sql`CREATE INDEX \`_shipping_zones_v_version_version_updated_at_idx\` ON \`_shipping_zones_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_shipping_zones_v_version_version_created_at_idx\` ON \`_shipping_zones_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_shipping_zones_v_created_at_idx\` ON \`_shipping_zones_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_shipping_zones_v_updated_at_idx\` ON \`_shipping_zones_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE TABLE \`_shipping_zones_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_shipping_zones_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_shipping_zones_v_rels_order_idx\` ON \`_shipping_zones_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_shipping_zones_v_rels_parent_idx\` ON \`_shipping_zones_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_shipping_zones_v_rels_path_idx\` ON \`_shipping_zones_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_shipping_zones_v_rels_users_id_idx\` ON \`_shipping_zones_v_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE TABLE \`_drop_reminders_v\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`parent_id\` text(36),
  	\`version_email\` text NOT NULL,
  	\`version_drop_id\` text(36) NOT NULL,
  	\`version_consented_at\` text NOT NULL,
  	\`version_claimed_at\` text,
  	\`version_sent_at\` text,
  	\`version_updated_at\` text,
  	\`version_created_at\` text,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`drop_reminders\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`version_drop_id\`) REFERENCES \`drops\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`_drop_reminders_v_parent_idx\` ON \`_drop_reminders_v\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_drop_reminders_v_version_version_email_idx\` ON \`_drop_reminders_v\` (\`version_email\`);`)
  await db.run(sql`CREATE INDEX \`_drop_reminders_v_version_version_drop_idx\` ON \`_drop_reminders_v\` (\`version_drop_id\`);`)
  await db.run(sql`CREATE INDEX \`_drop_reminders_v_version_version_updated_at_idx\` ON \`_drop_reminders_v\` (\`version_updated_at\`);`)
  await db.run(sql`CREATE INDEX \`_drop_reminders_v_version_version_created_at_idx\` ON \`_drop_reminders_v\` (\`version_created_at\`);`)
  await db.run(sql`CREATE INDEX \`_drop_reminders_v_created_at_idx\` ON \`_drop_reminders_v\` (\`created_at\`);`)
  await db.run(sql`CREATE INDEX \`_drop_reminders_v_updated_at_idx\` ON \`_drop_reminders_v\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`version_email_version_drop_idx\` ON \`_drop_reminders_v\` (\`version_email\`,\`version_drop_id\`);`)
  await db.run(sql`CREATE INDEX \`version_sentAt_version_claimedAt_idx\` ON \`_drop_reminders_v\` (\`version_sent_at\`,\`version_claimed_at\`);`)
  await db.run(sql`CREATE TABLE \`_drop_reminders_v_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`_drop_reminders_v\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`_drop_reminders_v_rels_order_idx\` ON \`_drop_reminders_v_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`_drop_reminders_v_rels_parent_idx\` ON \`_drop_reminders_v_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`_drop_reminders_v_rels_path_idx\` ON \`_drop_reminders_v_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`_drop_reminders_v_rels_users_id_idx\` ON \`_drop_reminders_v_rels\` (\`users_id\`);`)
}
