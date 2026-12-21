import type { MigrateUpArgs } from "@payloadcms/db-d1-sqlite";
import { getPayload } from "payload";
import type { Migration } from "payload";
import { beforeAll } from "vite-plus/test";
import { z } from "zod";

import { migrations } from "@/migrations";
import config from "@/payload.config";

// Payload types a migration's arguments as `unknown`, while the migrations it generates for D1
// take its D1 adapter's arguments, which are what the adapter passes in
const d1MigrationArgs = z.object({
  db: z.custom<MigrateUpArgs["db"]>(
    (value) => value !== null && value !== undefined
  ),
  payload: z.custom<MigrateUpArgs["payload"]>(
    (value) => value !== null && value !== undefined
  ),
  req: z.custom<MigrateUpArgs["req"]>(
    (value) => value !== null && value !== undefined
  ),
});

const forD1 = migrations.map(({ name, up, down }): Migration => ({
  name,
  up: async (args) => {
    await up(d1MigrationArgs.parse(args));
  },
  down: async (args) => {
    await down(d1MigrationArgs.parse(args));
  },
}));

// Payload's own migrations, applied to the test D1 once per test file
beforeAll(async () => {
  const payload = await getPayload({ config });
  await payload.db.migrate({ migrations: forD1 });
});
