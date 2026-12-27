import type { MigrateUpArgs, MigrateDownArgs } from "@payloadcms/db-d1-sqlite";
import { sql } from "@payloadcms/db-d1-sqlite";

// Fills in the URLs of breadcrumbs saved before the nested docs plugin generated them. Changes no
// schema, so there is no snapshot next to it.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`UPDATE \`categories_breadcrumbs\` SET \`url\` = '/?category=' || (SELECT \`slug\` FROM \`categories\` WHERE \`categories\`.\`id\` = \`categories_breadcrumbs\`.\`doc_id\`) WHERE \`url\` IS NULL;`)
  await db.run(sql`UPDATE \`article_categories_breadcrumbs\` SET \`url\` = '/journal?category=' || (SELECT \`slug\` FROM \`article_categories\` WHERE \`article_categories\`.\`id\` = \`article_categories_breadcrumbs\`.\`doc_id\`) WHERE \`url\` IS NULL;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`UPDATE \`categories_breadcrumbs\` SET \`url\` = NULL;`)
  await db.run(sql`UPDATE \`article_categories_breadcrumbs\` SET \`url\` = NULL;`)
}
