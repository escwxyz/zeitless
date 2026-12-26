import type { MigrateUpArgs, MigrateDownArgs } from "@payloadcms/db-d1-sqlite";
import { sql } from "@payloadcms/db-d1-sqlite";

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`checkouts\` ADD \`released_at\` text;`)
  // Checkouts ended before releases were recorded released their Pieces in the same request.
  // Mark them released, except any whose Piece is still Held without an active Checkout to hold
  // it: their release was interrupted, so the scheduled sweep finishes it.
  await db.run(
    sql`UPDATE \`checkouts\` SET \`released_at\` = \`updated_at\`
      WHERE \`state\` IN ('abandoned', 'expired', 'completed')
        AND NOT EXISTS (
          SELECT 1 FROM \`checkouts_lines\` \`line\`
          JOIN \`pieces\` \`piece\` ON \`piece\`.\`id\` = \`line\`.\`piece_id\`
          WHERE \`line\`.\`_parent_id\` = \`checkouts\`.\`id\` AND \`piece\`.\`state\` = 'held'
            AND NOT EXISTS (
              SELECT 1 FROM \`checkouts_lines\` \`other\`
              JOIN \`checkouts\` \`active\` ON \`active\`.\`id\` = \`other\`.\`_parent_id\`
              WHERE \`other\`.\`piece_id\` = \`line\`.\`piece_id\` AND \`active\`.\`state\` = 'active'
            )
        );`
  )
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`checkouts\` DROP COLUMN \`released_at\`;`)
}
