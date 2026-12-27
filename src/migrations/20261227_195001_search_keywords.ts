import type { MigrateUpArgs, MigrateDownArgs } from "@payloadcms/db-d1-sqlite";
import { sql } from "@payloadcms/db-d1-sqlite";

import { searchText } from "../modules/system/search/search-text";

interface Indexed {
  id: string
  title: string
  keywords: string
  created_at: string
}

// Besides the schema, rebuilds the index: it had no Articles, and Brands without a title. Each
// result reuses the ID of its document. The search plugin keeps the index up to date from here.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`search\` ADD \`keywords\` text;`)
  // Payload generates this without the cascade its own schema has
  await db.run(sql`ALTER TABLE \`search_rels\` ADD \`articles_id\` text(36) REFERENCES articles(id) ON DELETE cascade;`)
  await db.run(sql`CREATE INDEX \`search_rels_articles_id_idx\` ON \`search_rels\` (\`articles_id\`);`)

  await db.run(sql`DELETE FROM \`search_rels\`;`)
  await db.run(sql`DELETE FROM \`search\`;`)

  const pieces = await db.all<Indexed>(sql`SELECT \`id\`, \`title\`, \`created_at\`,
    \`title\`
      || ' ' || coalesce((SELECT group_concat(\`brands\`.\`name\`, ' ') FROM \`pieces_rels\` JOIN \`brands\` ON \`brands\`.\`id\` = \`pieces_rels\`.\`brands_id\` WHERE \`pieces_rels\`.\`parent_id\` = \`pieces\`.\`id\`), '')
      || ' ' || coalesce((SELECT \`name\` FROM \`categories\` WHERE \`categories\`.\`id\` = \`pieces\`.\`category_id\`), '')
      || ' ' || coalesce((SELECT group_concat(\`styles\`.\`name\`, ' ') FROM \`pieces_rels\` JOIN \`styles\` ON \`styles\`.\`id\` = \`pieces_rels\`.\`styles_id\` WHERE \`pieces_rels\`.\`parent_id\` = \`pieces\`.\`id\`), '')
      || ' ' || coalesce(\`era\`, '') AS \`keywords\`
    FROM \`pieces\`;`)
  const brands = await db.all<Indexed>(sql`SELECT \`id\`, \`name\` AS \`title\`, \`name\` AS \`keywords\`, \`created_at\` FROM \`brands\`;`)
  const articles = await db.all<Indexed>(sql`SELECT \`id\`, \`title\`, \`title\` || ' ' || coalesce(\`excerpt\`, '') AS \`keywords\`, \`created_at\` FROM \`articles\` WHERE \`_status\` = 'published';`)

  const index = async (docs: Indexed[], column: string) => {
    for (const { id, title, keywords, created_at } of docs) {
      await db.run(sql`INSERT INTO \`search\` (\`id\`, \`title\`, \`keywords\`, \`priority\`, \`created_at\`) VALUES (${id}, ${title}, ${searchText(keywords)}, 0, ${created_at});`)
      await db.run(sql`INSERT INTO \`search_rels\` (\`parent_id\`, \`path\`, ${sql.raw(column)}) VALUES (${id}, 'doc', ${id});`)
    }
  }

  await index(pieces, 'pieces_id')
  await index(brands, 'brands_id')
  await index(articles, 'articles_id')
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DELETE FROM \`search\` WHERE \`id\` IN (SELECT \`parent_id\` FROM \`search_rels\` WHERE \`articles_id\` IS NOT NULL);`)
  await db.run(sql`DELETE FROM \`search_rels\` WHERE \`articles_id\` IS NOT NULL;`)
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_search_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` text(36) NOT NULL,
  	\`path\` text NOT NULL,
  	\`pieces_id\` text(36),
  	\`brands_id\` text(36),
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`search\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`pieces_id\`) REFERENCES \`pieces\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`brands_id\`) REFERENCES \`brands\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`INSERT INTO \`__new_search_rels\`("id", "order", "parent_id", "path", "pieces_id", "brands_id") SELECT "id", "order", "parent_id", "path", "pieces_id", "brands_id" FROM \`search_rels\`;`)
  await db.run(sql`DROP TABLE \`search_rels\`;`)
  await db.run(sql`ALTER TABLE \`__new_search_rels\` RENAME TO \`search_rels\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(sql`CREATE INDEX \`search_rels_order_idx\` ON \`search_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`search_rels_parent_idx\` ON \`search_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`search_rels_path_idx\` ON \`search_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`search_rels_pieces_id_idx\` ON \`search_rels\` (\`pieces_id\`);`)
  await db.run(sql`CREATE INDEX \`search_rels_brands_id_idx\` ON \`search_rels\` (\`brands_id\`);`)
  await db.run(sql`ALTER TABLE \`search\` DROP COLUMN \`keywords\`;`)
}
