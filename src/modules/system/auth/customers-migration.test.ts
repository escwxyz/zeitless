import { env } from "cloudflare:workers";
import { getPayload } from "payload";
import { beforeAll, describe, expect, it } from "vite-plus/test";

import config from "@/payload.config";
import { forD1 } from "@/test/migrations";

type Value = string | number | null;

const rows = async <Row = Record<string, Value>>(
  query: string,
  ...values: string[]
) => {
  const { results } = await env.DATABASE.prepare(query)
    .bind(...values)
    .all<Row>();

  return results;
};

const SHOP_OBJECTS = `select name, type from sqlite_master
  where name not like '\\_cf%' escape '\\' and name not like 'sqlite%'`;

/** Empties the test database, whose migrations have all run already. */
async function dropEverything() {
  const objects = await rows<{ name: string; type: string }>(
    `${SHOP_OBJECTS} and type in ('view', 'trigger', 'table')
     order by type = 'table', name not like '%\\_rels' escape '\\', rowid desc`
  );

  await env.DATABASE.batch([
    env.DATABASE.prepare("pragma defer_foreign_keys = on"),
    ...objects.map(({ name, type }) =>
      env.DATABASE.prepare(`drop ${type} "${name}"`)
    ),
  ]);
}

/** An insert with these values, and a filler in every other column that needs one. */
async function insertInto(table: string, values: Record<string, Value>) {
  const required = await rows<{ name: string }>(
    `select name from pragma_table_info(?)
     where "notnull" = 1 and dflt_value is null and pk = 0`,
    table
  );

  const row = {
    ...Object.fromEntries(required.map(({ name }) => [name, "0"])),
    ...values,
  };

  const columns = Object.keys(row);

  return env.DATABASE.prepare(
    `insert into ${table} (${columns.join(", ")})
     values (${columns.map(() => "?").join(", ")})`
  ).bind(...Object.values(row));
}

/** Staff and a Customer in one table, with what refers to them. */
async function fillAsBefore() {
  const line = { _parent_id: "order", piece_id: "piece" };

  const inserts = await Promise.all([
    insertInto("users", {
      id: "ada",
      name: "Ada",
      email: "Ada@example.com",
      role: "admin",
    }),
    insertInto("users", {
      id: "jo",
      name: "Jo",
      email: "jo@example.com",
      role: "customer",
    }),
    insertInto("accounts", {
      id: "a1",
      user_id: "jo",
      provider_id: "credential",
    }),
    insertInto("accounts", { id: "a2", user_id: "jo", provider_id: "google" }),
    insertInto("sessions", { id: "session", user_id: "jo" }),
    insertInto("brands", { id: "brand" }),
    insertInto("brands_rels", {
      parent_id: "brand",
      path: "createdBy",
      users_id: "ada",
    }),
    insertInto("brands_rels", {
      parent_id: "brand",
      path: "updatedBy",
      users_id: "jo",
    }),
    insertInto("articles", { id: "article" }),
    insertInto("articles_rels", {
      parent_id: "article",
      path: "createdBy",
      users_id: "ada",
    }),
    insertInto("shipping_zones", { id: "zone" }),
    insertInto("pieces", { id: "piece" }),
    insertInto("orders", {
      id: "order",
      account_id: "jo",
      shipping_zone_id: "zone",
    }),
    insertInto("orders_lines", { ...line, id: "l1", _order: 1 }),
    insertInto("orders_lines", { ...line, id: "l2", _order: 2 }),
  ]);

  await env.DATABASE.batch(inserts);
}

describe("Customers migration", () => {
  beforeAll(async () => {
    const { db } = await getPayload({ config });
    const split = forD1.findIndex(({ name }) => name?.endsWith("_customers"));

    await dropEverything();
    await db.migrate({ migrations: forD1.slice(0, split) });
    await fillAsBefore();
    await db.migrate({ migrations: forD1.slice(0, split + 1) });
  });

  it("gives Staff their own table and keeps every Account", async () => {
    await expect(
      rows("select id, email, role, hash from users")
    ).resolves.toStrictEqual([
      { id: "ada", email: "ada@example.com", role: "admin", hash: null },
    ]);
    await expect(
      rows("select id, name from customers order by id")
    ).resolves.toStrictEqual([
      { id: "ada", name: "Ada" },
      { id: "jo", name: "Jo" },
    ]);
    await expect(
      rows("select id, user_id from accounts")
    ).resolves.toStrictEqual([{ id: "a2", user_id: "jo" }]);
  });

  it("keeps Orders with their lines and Account", async () => {
    await expect(
      rows(
        "select o.account_id, count(l.id) as lines from orders o join orders_lines l on l._parent_id = o.id group by o.id"
      )
    ).resolves.toStrictEqual([{ account_id: "jo", lines: 2 }]);
  });

  it("keeps who among Staff wrote a document", async () => {
    await expect(
      rows("select path, users_id from brands_rels")
    ).resolves.toStrictEqual([{ path: "createdBy", users_id: "ada" }]);
    await expect(
      rows("select path, users_id from articles_rels")
    ).resolves.toStrictEqual([{ path: "createdBy", users_id: "ada" }]);
  });

  it("points only sales and sign-in at Customers", async () => {
    await expect(
      rows(
        `select m.name || '.' || f."from" as reference from sqlite_master m
         join pragma_foreign_key_list(m.name) f
         where m.type = 'table' and f."table" = 'customers' order by 1`
      )
    ).resolves.toStrictEqual(
      [
        "accounts.user_id",
        "checkouts.account_id",
        "orders.account_id",
        "payload_locked_documents_rels.customers_id",
        "sessions.user_id",
      ].map((reference) => ({ reference }))
    );
    await expect(
      rows("select * from pragma_foreign_key_check")
    ).resolves.toStrictEqual([]);
  });
});
