import { getPayload } from "payload";
import { beforeAll } from "vite-plus/test";

import config from "@/payload.config";

import { forD1 } from "./migrations";

// Payload's own migrations, applied to the test D1 once per test file
beforeAll(async () => {
  const payload = await getPayload({ config });
  await payload.db.migrate({ migrations: forD1 });
});
