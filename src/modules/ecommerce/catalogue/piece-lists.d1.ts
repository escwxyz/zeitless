import type { PieceState } from "./piece-state";

/** Which Pieces a list shows. */
export interface PieceFilter {
  states: readonly PieceState[];
  /** Any of these Brands */
  brandIds?: readonly string[] | undefined;
  styleId?: string | undefined;
  /** Any of these Categories */
  categoryIds?: readonly string[] | undefined;
  dropId?: string | undefined;
  season?: { year: number; half: string } | undefined;
  era?: string | undefined;
  size?: string | undefined;
  condition?: string | undefined;
  fit?: string | undefined;
  /** Leaves this Piece out */
  exceptId?: string | undefined;
}

export interface PieceRange {
  order: "newest" | "title";
  limit: number;
  offset?: number;
}

/** SQL, and the values for its placeholders in order. */
interface Clause {
  sql: string;
  values: (string | number)[];
}

// Pieces can share a date or a title, so the ID decides between them
const ORDER_BY = {
  newest: "p.created_at DESC, p.id",
  title: "p.title, p.id",
} as const;

/** One placeholder however many values there are, as D1 takes at most 100 per query. */
const isOneOf = (column: string, values: readonly string[]): Clause => ({
  sql: `${column} IN (SELECT value FROM json_each(?))`,
  values: [JSON.stringify(values)],
});

const equals = (column: string, value: string | number | undefined): Clause[] =>
  value === undefined ? [] : [{ sql: `${column} = ?`, values: [value] }];

/** The Pieces related to any of these Brands or Styles. */
function related(
  path: "brands" | "styles",
  ids: readonly string[] | undefined
): Clause[] {
  if (ids === undefined) {
    return [];
  }

  const { sql, values } = isOneOf(`${path}_id`, ids);

  return [
    {
      // The `+` keeps SQLite from using the index on `path`, which a third of all rows share
      sql: `SELECT DISTINCT parent_id FROM pieces_rels WHERE +path = '${path}' AND ${sql}`,
      values,
    },
  ];
}

/**
 * `FROM` and `WHERE` for a filter. It starts from the index of a Piece's Brands or Styles, when
 * filtered by them, and `CROSS JOIN` keeps SQLite to that order. Left to choose, or asked through
 * Payload, it goes through every Piece in these states instead.
 */
function matching(filter: PieceFilter): Clause {
  const [first, ...others] = [
    ...related("brands", filter.brandIds),
    ...related(
      "styles",
      filter.styleId === undefined ? undefined : [filter.styleId]
    ),
  ];

  const conditions: Clause[] = [
    isOneOf("p.state", filter.states),
    ...others.map(({ sql, values }) => ({ sql: `p.id IN (${sql})`, values })),
    ...(filter.categoryIds === undefined
      ? []
      : [isOneOf("p.category_id", filter.categoryIds)]),
    ...equals("p.drop_id", filter.dropId),
    ...equals("p.season_year", filter.season?.year),
    ...equals("p.season_half", filter.season?.half),
    ...equals("p.era", filter.era),
    ...equals("p.size_label", filter.size),
    ...equals("p.condition", filter.condition),
    ...equals("p.fit", filter.fit),
    ...(filter.exceptId === undefined
      ? []
      : [{ sql: "p.id <> ?", values: [filter.exceptId] }]),
  ];

  const from =
    first === undefined
      ? "pieces p"
      : `(${first.sql}) r CROSS JOIN pieces p ON p.id = r.parent_id`;

  return {
    sql: `FROM ${from} WHERE ${conditions.map(({ sql }) => sql).join(" AND ")}`,
    values: [
      ...(first?.values ?? []),
      ...conditions.flatMap(({ values }) => values),
    ],
  };
}

/**
 * Finds and counts the Pieces of a list, reading as few rows as it can. It knows no access rules:
 * read the Pieces themselves through Payload.
 */
export function d1PieceLists(db: D1Database) {
  return {
    async ids(
      filter: PieceFilter,
      { order, limit, offset = 0 }: PieceRange
    ): Promise<string[]> {
      const { sql, values } = matching(filter);

      const { results } = await db
        .prepare(
          `SELECT p.id ${sql} ORDER BY ${ORDER_BY[order]} LIMIT ? OFFSET ?`
        )
        .bind(...values, limit, offset)
        .all<{ id: string }>();

      return results.map(({ id }) => id);
    },

    async count(filter: PieceFilter): Promise<number> {
      const { sql, values } = matching(filter);

      const total = await db
        .prepare(`SELECT count(*) AS total ${sql}`)
        .bind(...values)
        .first<number>("total");

      return total ?? 0;
    },
  };
}
