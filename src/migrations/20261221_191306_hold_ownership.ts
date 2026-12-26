import type { MigrateUpArgs, MigrateDownArgs } from "@payloadcms/db-d1-sqlite";
import { sql } from "@payloadcms/db-d1-sqlite";

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`pieces\` ADD \`held_by_checkout\` text;`)
  await db.run(sql`ALTER TABLE \`_pieces_v\` ADD \`version_held_by_checkout\` text;`)
  await db.run(sql`ALTER TABLE \`checkouts\` ADD \`release_blocked\` integer DEFAULT false;`)
  // Stripe sessions were created only after the entire Cart moved to Held. A line
  // alone can also belong to a Checkout that never finished acquiring its Holds.
  // Never break ties by timestamp: an earlier release may have been interrupted.
  await db.run(sql`UPDATE pieces SET held_by_checkout = (
    SELECT CASE WHEN count(*) = 1 AND nullif(max(c.stripe_session_id), '') IS NOT NULL THEN max(c.id) END
    FROM checkouts_lines l JOIN checkouts c ON c.id = l._parent_id
    WHERE l.piece_id = pieces.id AND c.released_at IS NULL
  ) WHERE state = 'held';`)
  // A conflict on one Piece blocks the entire Cart, including direct retries.
  await db.run(sql`UPDATE checkouts SET release_blocked = 1
    WHERE released_at IS NULL AND (
      NOT EXISTS (SELECT 1 FROM checkouts_lines WHERE _parent_id = checkouts.id)
      OR EXISTS (
        SELECT 1 FROM checkouts_lines l LEFT JOIN pieces p ON p.id = l.piece_id
        WHERE l._parent_id = checkouts.id AND p.held_by_checkout IS NOT checkouts.id
      )
    );`)
  // Earlier backfills sometimes inferred release solely from another active
  // line. Include all historical candidates for unowned Held Pieces as well.
  await db.run(sql`CREATE VIEW checkout_release_reconciliation AS
    SELECT c.id AS checkout_id, l.piece_id
    FROM checkouts c LEFT JOIN checkouts_lines l ON l._parent_id = c.id
    WHERE c.release_blocked = 1 AND c.released_at IS NULL
    UNION
    SELECT l._parent_id, p.id
    FROM pieces p LEFT JOIN checkouts_lines l ON l.piece_id = p.id
    WHERE p.state = 'held' AND p.held_by_checkout IS NULL;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP VIEW checkout_release_reconciliation;`)
  await db.run(sql`ALTER TABLE \`pieces\` DROP COLUMN \`held_by_checkout\`;`)
  await db.run(sql`ALTER TABLE \`_pieces_v\` DROP COLUMN \`version_held_by_checkout\`;`)
  await db.run(sql`ALTER TABLE \`checkouts\` DROP COLUMN \`release_blocked\`;`)
}
