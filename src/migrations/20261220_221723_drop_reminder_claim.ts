import type { MigrateUpArgs, MigrateDownArgs } from "@payloadcms/db-d1-sqlite";
import { sql } from "@payloadcms/db-d1-sqlite";

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`drop_reminders\` ADD \`claimed_at\` text;`);
  await db.run(
    sql`CREATE INDEX \`sentAt_claimedAt_idx\` ON \`drop_reminders\` (\`sent_at\`,\`claimed_at\`);`
  );
  await db.run(
    sql`ALTER TABLE \`_drop_reminders_v\` ADD \`version_claimed_at\` text;`
  );
  await db.run(
    sql`CREATE INDEX \`version_sentAt_version_claimedAt_idx\` ON \`_drop_reminders_v\` (\`version_sent_at\`,\`version_claimed_at\`);`
  );
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP INDEX \`sentAt_claimedAt_idx\`;`);
  await db.run(sql`ALTER TABLE \`drop_reminders\` DROP COLUMN \`claimed_at\`;`);
  await db.run(sql`DROP INDEX \`version_sentAt_version_claimedAt_idx\`;`);
  await db.run(
    sql`ALTER TABLE \`_drop_reminders_v\` DROP COLUMN \`version_claimed_at\`;`
  );
}
