import type { MigrateUpArgs, MigrateDownArgs } from "@payloadcms/db-d1-sqlite";
import { sql } from "@payloadcms/db-d1-sqlite";

// Payload generates the image columns without the "set null" its own schema has, which would keep
// Staff from deleting an image that a page is shared with
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`pieces\` ADD \`meta_title\` text;`)
  await db.run(sql`ALTER TABLE \`pieces\` ADD \`meta_description\` text;`)
  await db.run(sql`ALTER TABLE \`pieces\` ADD \`meta_image_id\` text(36) REFERENCES images(id) ON DELETE set null;`)
  await db.run(sql`CREATE INDEX \`pieces_meta_meta_image_idx\` ON \`pieces\` (\`meta_image_id\`);`)
  await db.run(sql`ALTER TABLE \`drops\` ADD \`meta_title\` text;`)
  await db.run(sql`ALTER TABLE \`drops\` ADD \`meta_description\` text;`)
  await db.run(sql`ALTER TABLE \`drops\` ADD \`meta_image_id\` text(36) REFERENCES images(id) ON DELETE set null;`)
  await db.run(sql`CREATE INDEX \`drops_meta_meta_image_idx\` ON \`drops\` (\`meta_image_id\`);`)
  await db.run(sql`ALTER TABLE \`brands\` ADD \`meta_title\` text;`)
  await db.run(sql`ALTER TABLE \`brands\` ADD \`meta_description\` text;`)
  await db.run(sql`ALTER TABLE \`brands\` ADD \`meta_image_id\` text(36) REFERENCES images(id) ON DELETE set null;`)
  await db.run(sql`CREATE INDEX \`brands_meta_meta_image_idx\` ON \`brands\` (\`meta_image_id\`);`)
  await db.run(sql`ALTER TABLE \`articles\` ADD \`meta_title\` text;`)
  await db.run(sql`ALTER TABLE \`articles\` ADD \`meta_description\` text;`)
  await db.run(sql`ALTER TABLE \`articles\` ADD \`meta_image_id\` text(36) REFERENCES images(id) ON DELETE set null;`)
  await db.run(sql`CREATE INDEX \`articles_meta_meta_image_idx\` ON \`articles\` (\`meta_image_id\`);`)
  await db.run(sql`ALTER TABLE \`_articles_v\` ADD \`version_meta_title\` text;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` ADD \`version_meta_description\` text;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` ADD \`version_meta_image_id\` text(36) REFERENCES images(id) ON DELETE set null;`)
  await db.run(sql`CREATE INDEX \`_articles_v_version_meta_version_meta_image_idx\` ON \`_articles_v\` (\`version_meta_image_id\`);`)
}

// Payload generates new tables to copy everything into. Dropping the old ones could cascade to
// what refers to them, and only these columns have to go.
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP INDEX \`pieces_meta_meta_image_idx\`;`)
  await db.run(sql`ALTER TABLE \`pieces\` DROP COLUMN \`meta_title\`;`)
  await db.run(sql`ALTER TABLE \`pieces\` DROP COLUMN \`meta_description\`;`)
  await db.run(sql`ALTER TABLE \`pieces\` DROP COLUMN \`meta_image_id\`;`)
  await db.run(sql`DROP INDEX \`drops_meta_meta_image_idx\`;`)
  await db.run(sql`ALTER TABLE \`drops\` DROP COLUMN \`meta_title\`;`)
  await db.run(sql`ALTER TABLE \`drops\` DROP COLUMN \`meta_description\`;`)
  await db.run(sql`ALTER TABLE \`drops\` DROP COLUMN \`meta_image_id\`;`)
  await db.run(sql`DROP INDEX \`brands_meta_meta_image_idx\`;`)
  await db.run(sql`ALTER TABLE \`brands\` DROP COLUMN \`meta_title\`;`)
  await db.run(sql`ALTER TABLE \`brands\` DROP COLUMN \`meta_description\`;`)
  await db.run(sql`ALTER TABLE \`brands\` DROP COLUMN \`meta_image_id\`;`)
  await db.run(sql`DROP INDEX \`articles_meta_meta_image_idx\`;`)
  await db.run(sql`ALTER TABLE \`articles\` DROP COLUMN \`meta_title\`;`)
  await db.run(sql`ALTER TABLE \`articles\` DROP COLUMN \`meta_description\`;`)
  await db.run(sql`ALTER TABLE \`articles\` DROP COLUMN \`meta_image_id\`;`)
  await db.run(sql`DROP INDEX \`_articles_v_version_meta_version_meta_image_idx\`;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` DROP COLUMN \`version_meta_title\`;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` DROP COLUMN \`version_meta_description\`;`)
  await db.run(sql`ALTER TABLE \`_articles_v\` DROP COLUMN \`version_meta_image_id\`;`)
}
