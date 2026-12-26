import type { MigrateUpArgs, MigrateDownArgs } from "@payloadcms/db-d1-sqlite";
import { sql } from "@payloadcms/db-d1-sqlite";

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`checkouts\` ADD \`shipping_address_name\` text;`)
  await db.run(sql`ALTER TABLE \`checkouts\` ADD \`shipping_address_line1\` text;`)
  await db.run(sql`ALTER TABLE \`checkouts\` ADD \`shipping_address_line2\` text;`)
  await db.run(sql`ALTER TABLE \`checkouts\` ADD \`shipping_address_postal_code\` text;`)
  await db.run(sql`ALTER TABLE \`checkouts\` ADD \`shipping_address_city\` text;`)
  await db.run(sql`ALTER TABLE \`checkouts\` ADD \`shipping_address_region\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`checkouts\` DROP COLUMN \`shipping_address_name\`;`)
  await db.run(sql`ALTER TABLE \`checkouts\` DROP COLUMN \`shipping_address_line1\`;`)
  await db.run(sql`ALTER TABLE \`checkouts\` DROP COLUMN \`shipping_address_line2\`;`)
  await db.run(sql`ALTER TABLE \`checkouts\` DROP COLUMN \`shipping_address_postal_code\`;`)
  await db.run(sql`ALTER TABLE \`checkouts\` DROP COLUMN \`shipping_address_city\`;`)
  await db.run(sql`ALTER TABLE \`checkouts\` DROP COLUMN \`shipping_address_region\`;`)
}
