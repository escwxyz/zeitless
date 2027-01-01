import type { MigrateUpArgs, MigrateDownArgs } from '@payloadcms/db-d1-sqlite'
import { sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`measurement_names\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`name\` text NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`measurement_names_name_idx\` ON \`measurement_names\` (\`name\`);`)
  await db.run(sql`CREATE INDEX \`measurement_names_updated_at_idx\` ON \`measurement_names\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`measurement_names_created_at_idx\` ON \`measurement_names\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`measurement_names_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`measurement_names\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`measurement_names_rels_order_idx\` ON \`measurement_names_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`measurement_names_rels_parent_idx\` ON \`measurement_names_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`measurement_names_rels_path_idx\` ON \`measurement_names_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`measurement_names_rels_users_id_idx\` ON \`measurement_names_rels\` (\`users_id\`);`)
  // The names Staff could choose until now, and any other a Piece has, each with a random UUID
  await db.run(sql`INSERT INTO \`measurement_names\` (\`id\`, \`name\`)
  SELECT lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-' || substr('89ab', 1 + (random() & 3), 1) || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6))), \`name\`
  FROM (
  	SELECT column1 AS \`name\` FROM (VALUES ('Pit to pit'), ('Length'), ('Shoulder'), ('Sleeve'), ('Waist'), ('Hip'), ('Inseam'), ('Rise'), ('Leg opening'), ('Insole'))
  	UNION SELECT \`name\` FROM \`pieces_measurements\`
  );`)
  // Built again instead of altered: SQLite can't add a required column to a table with rows
  await db.run(sql`CREATE TABLE \`__new_pieces_measurements\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`name_id\` text(36) NOT NULL,
  	\`cm\` numeric NOT NULL,
  	\`_uuid\` text,
  	FOREIGN KEY (\`name_id\`) REFERENCES \`measurement_names\`(\`id\`) ON UPDATE no action ON DELETE set null,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`pieces\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`INSERT INTO \`__new_pieces_measurements\` ("_order", "_parent_id", "id", "name_id", "cm", "_uuid") SELECT m."_order", m."_parent_id", m."id", n."id", m."cm", m."_uuid" FROM \`pieces_measurements\` m LEFT JOIN \`measurement_names\` n ON n."name" = m."name";`)
  await db.run(sql`DROP TABLE \`pieces_measurements\`;`)
  await db.run(sql`ALTER TABLE \`__new_pieces_measurements\` RENAME TO \`pieces_measurements\`;`)
  await db.run(sql`CREATE INDEX \`pieces_measurements_order_idx\` ON \`pieces_measurements\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`pieces_measurements_parent_id_idx\` ON \`pieces_measurements\` (\`_parent_id\`);`)
  await db.run(sql`CREATE UNIQUE INDEX \`pieces_measurements_parent_uuid_idx\` ON \`pieces_measurements\` (\`_parent_id\`,\`_uuid\`);`)
  await db.run(sql`CREATE INDEX \`pieces_measurements_name_idx\` ON \`pieces_measurements\` (\`name_id\`);`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`measurement_names_id\` text(36) REFERENCES measurement_names(id);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_measurement_names_id_idx\` ON \`payload_locked_documents_rels\` (\`measurement_names_id\`);`)
  await db.run(sql`ALTER TABLE \`data_versions\` ADD \`measurement_names\` numeric DEFAULT 0 NOT NULL;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`__new_pieces_measurements\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` text(36) NOT NULL,
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`name\` text NOT NULL,
  	\`cm\` numeric NOT NULL,
  	\`_uuid\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`pieces\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`INSERT INTO \`__new_pieces_measurements\`("_order", "_parent_id", "id", "name", "cm", "_uuid") SELECT m."_order", m."_parent_id", m."id", n."name", m."cm", m."_uuid" FROM \`pieces_measurements\` m LEFT JOIN \`measurement_names\` n ON n."id" = m."name_id";`)
  await db.run(sql`DROP TABLE \`pieces_measurements\`;`)
  await db.run(sql`ALTER TABLE \`__new_pieces_measurements\` RENAME TO \`pieces_measurements\`;`)
  await db.run(sql`CREATE INDEX \`pieces_measurements_order_idx\` ON \`pieces_measurements\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`pieces_measurements_parent_id_idx\` ON \`pieces_measurements\` (\`_parent_id\`);`)
  await db.run(sql`CREATE UNIQUE INDEX \`pieces_measurements_parent_uuid_idx\` ON \`pieces_measurements\` (\`_parent_id\`,\`_uuid\`);`)
  await db.run(sql`CREATE TABLE \`__new_payload_locked_documents_rels\` (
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
  	\`shipments_id\` text(36),
  	\`checkouts_id\` text,
  	\`withdrawals_id\` text(36),
  	\`payment_events_id\` text(36),
  	\`exchange_rates_id\` text(36),
  	\`shipping_zones_id\` text(36),
  	\`articles_id\` text(36),
  	\`article_categories_id\` text(36),
  	\`drop_announcements_id\` text(36),
  	\`drop_reminders_id\` text(36),
  	\`subscribers_id\` text(36),
  	\`faqs_id\` text(36),
  	\`users_id\` text(36),
  	\`customers_id\` text(36),
  	\`sessions_id\` text(36),
  	\`accounts_id\` text(36),
  	\`verifications_id\` text(36),
  	\`search_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_locked_documents\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`pieces_id\`) REFERENCES \`pieces\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`drops_id\`) REFERENCES \`drops\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`brands_id\`) REFERENCES \`brands\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`categories_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`styles_id\`) REFERENCES \`styles\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`images_id\`) REFERENCES \`images\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`videos_id\`) REFERENCES \`videos\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`orders_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`shipments_id\`) REFERENCES \`shipments\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`checkouts_id\`) REFERENCES \`checkouts\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`withdrawals_id\`) REFERENCES \`withdrawals\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`payment_events_id\`) REFERENCES \`payment_events\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`exchange_rates_id\`) REFERENCES \`exchange_rates\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`shipping_zones_id\`) REFERENCES \`shipping_zones\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`articles_id\`) REFERENCES \`articles\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`article_categories_id\`) REFERENCES \`article_categories\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`drop_announcements_id\`) REFERENCES \`drop_announcements\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`drop_reminders_id\`) REFERENCES \`drop_reminders\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`subscribers_id\`) REFERENCES \`subscribers\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`faqs_id\`) REFERENCES \`faqs\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`customers_id\`) REFERENCES \`customers\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`sessions_id\`) REFERENCES \`sessions\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`accounts_id\`) REFERENCES \`accounts\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`verifications_id\`) REFERENCES \`verifications\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`search_id\`) REFERENCES \`search\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`INSERT INTO \`__new_payload_locked_documents_rels\`("id", "order", "parent_id", "path", "pieces_id", "drops_id", "brands_id", "categories_id", "styles_id", "images_id", "videos_id", "orders_id", "shipments_id", "checkouts_id", "withdrawals_id", "payment_events_id", "exchange_rates_id", "shipping_zones_id", "articles_id", "article_categories_id", "drop_announcements_id", "drop_reminders_id", "subscribers_id", "faqs_id", "users_id", "customers_id", "sessions_id", "accounts_id", "verifications_id", "search_id") SELECT "id", "order", "parent_id", "path", "pieces_id", "drops_id", "brands_id", "categories_id", "styles_id", "images_id", "videos_id", "orders_id", "shipments_id", "checkouts_id", "withdrawals_id", "payment_events_id", "exchange_rates_id", "shipping_zones_id", "articles_id", "article_categories_id", "drop_announcements_id", "drop_reminders_id", "subscribers_id", "faqs_id", "users_id", "customers_id", "sessions_id", "accounts_id", "verifications_id", "search_id" FROM \`payload_locked_documents_rels\`;`)
  await db.run(sql`DROP TABLE \`payload_locked_documents_rels\`;`)
  await db.run(sql`ALTER TABLE \`__new_payload_locked_documents_rels\` RENAME TO \`payload_locked_documents_rels\`;`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_order_idx\` ON \`payload_locked_documents_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_parent_idx\` ON \`payload_locked_documents_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_path_idx\` ON \`payload_locked_documents_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_pieces_id_idx\` ON \`payload_locked_documents_rels\` (\`pieces_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_drops_id_idx\` ON \`payload_locked_documents_rels\` (\`drops_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_brands_id_idx\` ON \`payload_locked_documents_rels\` (\`brands_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_categories_id_idx\` ON \`payload_locked_documents_rels\` (\`categories_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_styles_id_idx\` ON \`payload_locked_documents_rels\` (\`styles_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_images_id_idx\` ON \`payload_locked_documents_rels\` (\`images_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_videos_id_idx\` ON \`payload_locked_documents_rels\` (\`videos_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_orders_id_idx\` ON \`payload_locked_documents_rels\` (\`orders_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_shipments_id_idx\` ON \`payload_locked_documents_rels\` (\`shipments_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_checkouts_id_idx\` ON \`payload_locked_documents_rels\` (\`checkouts_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_withdrawals_id_idx\` ON \`payload_locked_documents_rels\` (\`withdrawals_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_payment_events_id_idx\` ON \`payload_locked_documents_rels\` (\`payment_events_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_exchange_rates_id_idx\` ON \`payload_locked_documents_rels\` (\`exchange_rates_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_shipping_zones_id_idx\` ON \`payload_locked_documents_rels\` (\`shipping_zones_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_articles_id_idx\` ON \`payload_locked_documents_rels\` (\`articles_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_article_categories_id_idx\` ON \`payload_locked_documents_rels\` (\`article_categories_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_drop_announcements_id_idx\` ON \`payload_locked_documents_rels\` (\`drop_announcements_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_drop_reminders_id_idx\` ON \`payload_locked_documents_rels\` (\`drop_reminders_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_subscribers_id_idx\` ON \`payload_locked_documents_rels\` (\`subscribers_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_faqs_id_idx\` ON \`payload_locked_documents_rels\` (\`faqs_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_users_id_idx\` ON \`payload_locked_documents_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_customers_id_idx\` ON \`payload_locked_documents_rels\` (\`customers_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_sessions_id_idx\` ON \`payload_locked_documents_rels\` (\`sessions_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_accounts_id_idx\` ON \`payload_locked_documents_rels\` (\`accounts_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_verifications_id_idx\` ON \`payload_locked_documents_rels\` (\`verifications_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_search_id_idx\` ON \`payload_locked_documents_rels\` (\`search_id\`);`)
  await db.run(sql`ALTER TABLE \`data_versions\` DROP COLUMN \`measurement_names\`;`)
  // Last, once nothing refers to them any more
  await db.run(sql`DROP TABLE \`measurement_names_rels\`;`)
  await db.run(sql`DROP TABLE \`measurement_names\`;`)
}
