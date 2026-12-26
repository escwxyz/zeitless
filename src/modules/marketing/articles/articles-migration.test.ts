import { env } from "cloudflare:workers";
import { createPayloadRequest, getPayload } from "payload";
import { describe, expect, it } from "vite-plus/test";

import * as articles from "@/migrations/20261226_182939_articles";
import config from "@/payload.config";

const lockIds = async () => {
  const { results } = await env.DATABASE.prepare(
    "SELECT id FROM payload_locked_documents ORDER BY id"
  ).all<{ id: string }>();

  return results.map(({ id }) => id);
};

describe("Articles migration", () => {
  it("rolls back while Articles and their categories are locked for editing", async () => {
    const payload = await getPayload({ config });

    await env.DATABASE.batch(
      [
        "INSERT INTO article_categories (id, name, slug) VALUES ('care', 'Care', 'care')",
        "INSERT INTO article_categories (id, name, slug, parent_id) VALUES ('washing', 'Washing', 'washing', 'care')",
        "INSERT INTO articles (id, title, slug, category_id) VALUES ('article', 'Article', 'article', 'washing')",
        "INSERT INTO _articles_v (id, parent_id, version_category_id) VALUES ('version', 'article', 'washing')",
        "INSERT INTO styles (id, name, slug) VALUES ('style', 'Style', 'style')",
        "INSERT INTO payload_locked_documents (id) VALUES ('article-lock'), ('category-lock'), ('style-lock')",
        "INSERT INTO payload_locked_documents_rels (parent_id, path, articles_id) VALUES ('article-lock', 'document', 'article')",
        "INSERT INTO payload_locked_documents_rels (parent_id, path, article_categories_id) VALUES ('category-lock', 'document', 'washing')",
        "INSERT INTO payload_locked_documents_rels (parent_id, path, styles_id) VALUES ('style-lock', 'document', 'style')",
      ].map((statement) => env.DATABASE.prepare(statement))
    );

    const args = {
      db: payload.db.drizzle,
      payload,
      req: await createPayloadRequest({ payload }),
    };

    await articles.down(args);

    // Only the locks on what no longer exists are gone
    await expect(lockIds()).resolves.toStrictEqual(["style-lock"]);

    const { results } = await env.DATABASE.prepare(
      "SELECT parent_id, styles_id FROM payload_locked_documents_rels"
    ).all();

    expect(results).toStrictEqual([
      { parent_id: "style-lock", styles_id: "style" },
    ]);

    // And it can be applied again
    await articles.up(args);

    await expect(
      payload.count({ collection: "articles", overrideAccess: true })
    ).resolves.toStrictEqual({ totalDocs: 0 });
  });
});
