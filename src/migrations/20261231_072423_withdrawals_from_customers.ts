import type { MigrateUpArgs, MigrateDownArgs } from "@payloadcms/db-d1-sqlite";
import { sql } from "@payloadcms/db-d1-sqlite";

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`withdrawals\` ADD \`customer_name\` text;`)
  await db.run(sql`ALTER TABLE \`withdrawals\` ADD \`refunds_shipping\` integer;`)
  await db.run(sql`ALTER TABLE \`withdrawals\` ADD \`announced_at\` text;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`withdrawals\` DROP COLUMN \`customer_name\`;`)
  await db.run(sql`ALTER TABLE \`withdrawals\` DROP COLUMN \`refunds_shipping\`;`)
  await db.run(sql`ALTER TABLE \`withdrawals\` DROP COLUMN \`announced_at\`;`)
}
