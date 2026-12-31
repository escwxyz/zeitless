import { z } from "zod";

import { searchWords } from "@/modules/system/search/search-text";
import { LEGAL_PAGES } from "@/modules/system/site/legal-pages";

import { SEARCHED_PIECE_STATES } from "./documents.server";
import type { DocumentRef } from "./knowledge.schema";

const MAX_MATCHES = 40;

const match = z.object({
  collection: z.enum(["pieces", "brands", "articles", "faqs"]),
  id: z.string(),
});

/** Most of the words, so a question's small words don't bring up everything. */
const enough = (words: readonly string[]) => Math.ceil(words.length / 2);

/** The database doesn't list Legal Pages for the search, and there are only four. */
function legalPagesNamed(words: readonly string[]): DocumentRef[] {
  return LEGAL_PAGES.filter(({ title }) => {
    const named = searchWords(title);

    return words.filter((word) => named.includes(word)).length >= enough(words);
  }).map(({ slug }) => ({ collection: "legal-pages" as const, id: slug }));
}

/**
 * Finds documents by the words of their names, best match first. The meaning of a name is weak:
 * an index of meanings takes one Brand for another, and this doesn't.
 */
export async function findByNames(
  db: D1Database,
  query: string
): Promise<DocumentRef[]> {
  const words = searchWords(query);

  if (words.length === 0) {
    return [];
  }

  // Each at the start of a word. Not LIKE, which D1 limits to short patterns.
  const matching = words
    .map(() => "(instr(' ' || search.keywords, ' ' || ?) > 0)")
    .join(" + ");

  const states = SEARCHED_PIECE_STATES.map(() => "?").join(", ");

  const { results } = await db
    .prepare(
      `SELECT collection, id FROM (
        SELECT
          CASE
            WHEN rels.pieces_id IS NOT NULL THEN 'pieces'
            WHEN rels.brands_id IS NOT NULL THEN 'brands'
            WHEN rels.articles_id IS NOT NULL THEN 'articles'
            ELSE 'faqs'
          END AS collection,
          coalesce(rels.pieces_id, rels.brands_id, rels.articles_id, rels.faqs_id) AS id,
          ${matching} AS matches,
          search.priority AS priority,
          search.created_at AS created_at
        FROM search
        JOIN search_rels AS rels ON rels.parent_id = search.id AND rels.path = 'doc'
        LEFT JOIN pieces ON pieces.id = rels.pieces_id
        WHERE pieces.id IS NULL OR pieces.state IN (${states})
      )
      WHERE id IS NOT NULL AND matches >= ?
      ORDER BY matches DESC, priority DESC, created_at DESC, id
      LIMIT ?`
    )
    .bind(...words, ...SEARCHED_PIECE_STATES, enough(words), MAX_MATCHES)
    .all();

  return [...legalPagesNamed(words), ...z.array(match).parse(results)];
}
