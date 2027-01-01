import { reset } from "cloudflare:test";
import { getPayload } from "payload";
import { afterAll, beforeAll, vi } from "vite-plus/test";

import { overrideCommerceDeps } from "@/modules/ecommerce/commerce/runtime.server";
import { overrideAssistant } from "@/modules/support/assistant/runtime.server";
import { overrideKnowledgeDeps } from "@/modules/support/knowledge/runtime.server";
import { overrideSupportDeps } from "@/modules/support/runtime.server";
import { forgetKeptData } from "@/modules/system/kept-data/kept-data.server";
import config from "@/payload.config";

import { migrateTestDatabase } from "./migrations";
import { forgetListing } from "./shop";

// Test files share a Worker, as loading Payload takes far longer than most tests (see `test` in
// vite.config.ts). Each file still starts with empty storage and Payload's own migrations.
beforeAll(async () => {
  await reset();
  forgetListing();
  forgetKeptData();

  await migrateTestDatabase(await getPayload({ config }));
});

// What a file replaced would otherwise stay replaced for the next one
afterAll(() => {
  overrideCommerceDeps(undefined);
  overrideAssistant(null);
  overrideKnowledgeDeps({});
  overrideSupportDeps({});
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
