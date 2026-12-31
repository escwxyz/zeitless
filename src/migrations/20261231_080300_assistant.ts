import type { MigrateUpArgs, MigrateDownArgs } from '@payloadcms/db-d1-sqlite'
import { sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`chat_settings\` ADD \`greeting\` text;`)
  await db.run(sql`ALTER TABLE \`chat_settings\` ADD \`assistant\` integer DEFAULT false NOT NULL;`)
  await db.run(sql`ALTER TABLE \`chat_settings\` ADD \`guidance\` text;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`chat_settings\` DROP COLUMN \`greeting\`;`)
  await db.run(sql`ALTER TABLE \`chat_settings\` DROP COLUMN \`assistant\`;`)
  await db.run(sql`ALTER TABLE \`chat_settings\` DROP COLUMN \`guidance\`;`)
}
