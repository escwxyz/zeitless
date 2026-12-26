import type { MigrateUpArgs, MigrateDownArgs } from "@payloadcms/db-d1-sqlite";
import { sql } from "@payloadcms/db-d1-sqlite";

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`shipments\` (
  	\`id\` text(36) PRIMARY KEY NOT NULL,
  	\`order_id\` text(36) NOT NULL,
  	\`carrier\` text DEFAULT 'DHL' NOT NULL,
  	\`tracking_number\` text NOT NULL,
  	\`sent_at\` text,
  	\`delivered_at\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`order_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`shipments_order_idx\` ON \`shipments\` (\`order_id\`);`)
  await db.run(sql`CREATE INDEX \`shipments_updated_at_idx\` ON \`shipments\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`shipments_created_at_idx\` ON \`shipments\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`shipments_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`pieces_id\` text(36),
  	\`users_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`shipments\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`pieces_id\`) REFERENCES \`pieces\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`shipments_rels_order_idx\` ON \`shipments_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`shipments_rels_parent_idx\` ON \`shipments_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`shipments_rels_path_idx\` ON \`shipments_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`shipments_rels_pieces_id_idx\` ON \`shipments_rels\` (\`pieces_id\`);`)
  await db.run(sql`CREATE INDEX \`shipments_rels_users_id_idx\` ON \`shipments_rels\` (\`users_id\`);`)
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
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`shipments_id\` text(36) REFERENCES shipments(id);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_shipments_id_idx\` ON \`payload_locked_documents_rels\` (\`shipments_id\`);`)
  // Each Order's single Shipment becomes one Shipment holding all of its Pieces. Hand-written:
  // payload migrate:create only adds and drops the columns. shipOrder always set shipped_at with
  // the tracking number; an Order without one is dated by its last update rather than left unsent.
  await db.run(sql`INSERT INTO \`shipments\` (id, order_id, carrier, tracking_number, sent_at, delivered_at, updated_at, created_at)
    SELECT
      lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' ||
        substr(lower(hex(randomblob(2))), 2) || '-' ||
        substr('89ab', 1 + (abs(random()) % 4), 1) || substr(lower(hex(randomblob(2))), 2) || '-' ||
        lower(hex(randomblob(6))),
      id, shipment_carrier, shipment_tracking_number,
      coalesce(shipment_shipped_at, updated_at), shipment_delivered_at,
      coalesce(shipment_shipped_at, updated_at), coalesce(shipment_shipped_at, updated_at)
    FROM \`orders\`
    WHERE coalesce(shipment_carrier, '') <> '' AND coalesce(shipment_tracking_number, '') <> '';`)
  await db.run(sql`INSERT INTO \`shipments_rels\` ("order", parent_id, path, pieces_id)
    SELECT l._order, s.id, 'pieces', l.piece_id
    FROM \`shipments\` s JOIN \`orders_lines\` l ON l._parent_id = s.order_id;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`shipment_carrier\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`shipment_tracking_number\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`shipment_shipped_at\`;`)
  await db.run(sql`ALTER TABLE \`orders\` DROP COLUMN \`shipment_delivered_at\`;`)
  await db.run(sql`ALTER TABLE \`_orders_v\` DROP COLUMN \`version_shipment_carrier\`;`)
  await db.run(sql`ALTER TABLE \`_orders_v\` DROP COLUMN \`version_shipment_tracking_number\`;`)
  await db.run(sql`ALTER TABLE \`_orders_v\` DROP COLUMN \`version_shipment_shipped_at\`;`)
  await db.run(sql`ALTER TABLE \`_orders_v\` DROP COLUMN \`version_shipment_delivered_at\`;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`orders\` ADD \`shipment_carrier\` text;`)
  await db.run(sql`ALTER TABLE \`orders\` ADD \`shipment_tracking_number\` text;`)
  await db.run(sql`ALTER TABLE \`orders\` ADD \`shipment_shipped_at\` text;`)
  await db.run(sql`ALTER TABLE \`orders\` ADD \`shipment_delivered_at\` text;`)
  await db.run(sql`ALTER TABLE \`_orders_v\` ADD \`version_shipment_carrier\` text;`)
  await db.run(sql`ALTER TABLE \`_orders_v\` ADD \`version_shipment_tracking_number\` text;`)
  await db.run(sql`ALTER TABLE \`_orders_v\` ADD \`version_shipment_shipped_at\` text;`)
  await db.run(sql`ALTER TABLE \`_orders_v\` ADD \`version_shipment_delivered_at\` text;`)
  // One Shipment per Order again: the most recently sent one. The others are lost.
  await db.run(sql`UPDATE \`orders\` SET
      shipment_carrier = s.carrier,
      shipment_tracking_number = s.tracking_number,
      shipment_shipped_at = s.sent_at,
      shipment_delivered_at = s.delivered_at
    FROM (
      SELECT order_id, carrier, tracking_number, sent_at, delivered_at,
        row_number() OVER (PARTITION BY order_id ORDER BY sent_at DESC) AS latest
      FROM \`shipments\` WHERE sent_at IS NOT NULL
    ) AS s
    WHERE s.order_id = orders.id AND s.latest = 1;`)
  // Dropping columns, not rebuilding the table, which on D1 would run its cascades
  await db.run(sql`DROP INDEX \`payload_locked_documents_rels_shipments_id_idx\`;`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` DROP COLUMN \`shipments_id\`;`)
  await db.run(sql`DROP TABLE \`_shipments_v_rels\`;`)
  await db.run(sql`DROP TABLE \`_shipments_v\`;`)
  await db.run(sql`DROP TABLE \`shipments_rels\`;`)
  await db.run(sql`DROP TABLE \`shipments\`;`)
}
