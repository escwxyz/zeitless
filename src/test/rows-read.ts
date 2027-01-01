import { env } from "cloudflare:workers";
import { vi } from "vite-plus/test";

interface Query {
  sql: string;
  values: unknown[];
}

/**
 * What `work` costs on D1: its queries, and the rows they read by D1's own count. Payload's driver
 * doesn't pass that count on, so each query is run once more to ask for it. Writes are left out.
 */
export async function rowsRead(work: () => Promise<object> | Promise<void>) {
  const queries: Query[] = [];
  const prepare = env.DATABASE.prepare.bind(env.DATABASE);

  const spy = vi
    .spyOn(env.DATABASE, "prepare")
    .mockImplementation((sql: string) => {
      const statement = prepare(sql);
      const bind = statement.bind.bind(statement);
      const query: Query = { sql, values: [] };

      queries.push(query);

      vi.spyOn(statement, "bind").mockImplementation((...values) => {
        query.values = values;

        return bind(...values);
      });

      return statement;
    });

  try {
    await work();
  } finally {
    spy.mockRestore();
  }

  const reads = queries.filter(({ sql }) => /^\s*select/iu.test(sql));

  const costs = await Promise.all(
    reads.map(async ({ sql, values }) => {
      const { meta } = await prepare(sql)
        .bind(...values)
        .all();

      return meta.rows_read;
    })
  );

  return {
    rows: costs.reduce((total, rows) => total + rows, 0),
    queries: reads.map(({ sql }) => sql),
  };
}
