import type { MigrateUpArgs, MigrateDownArgs } from "@payloadcms/db-d1-sqlite";
import { sql } from "@payloadcms/db-d1-sqlite";

// The catalogue moved from the homepage to `/shop`, which the breadcrumbs of Categories link to.
// Changes no schema, so there is no snapshot next to it.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`UPDATE \`categories_breadcrumbs\` SET \`url\` = '/shop' || substr(\`url\`, 2) WHERE \`url\` LIKE '/?category=%';`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`UPDATE \`categories_breadcrumbs\` SET \`url\` = substr(\`url\`, 6) WHERE \`url\` LIKE '/shop?category=%';`)
  await db.run(sql`UPDATE \`categories_breadcrumbs\` SET \`url\` = '/' || \`url\` WHERE \`url\` LIKE '?category=%';`)
}
