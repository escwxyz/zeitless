// The Worker's entry. TanStack Start finds this file as its custom server entry, and Wrangler
// (`main` in wrangler.jsonc) builds it into the Worker, so it also carries the Workers-only
// services: the Durable Objects, the Cron trigger and the email Queue.
import handler, { createServerEntry } from "@tanstack/react-start/server-entry";

import { workerHandlers } from "@/worker";
import type { WorkerHandler } from "@/worker";

// Wrangler binds each Durable Object by its class name, so this module must export it.
export {
  CheckoutRelease,
  CustomerCheckouts,
  PaymentSettlement,
  PieceHold,
} from "@/worker/dos";

const app = createServerEntry({
  fetch: async (request, opts) => await handler.fetch(request, opts),
});

export default {
  // Workers passes `env` and `ctx` as further arguments, which aren't Start's request options
  fetch: async (request) => await app.fetch(request),
  ...workerHandlers,
} satisfies WorkerHandler;
