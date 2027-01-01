// The Worker's entry. TanStack Start finds this file as its custom server entry, and Wrangler
// (`main` in wrangler.jsonc) builds it into the Worker, so it also carries the Workers-only
// services: the Durable Objects, the Cron trigger and the email Queue.
import handler, { createServerEntry } from "@tanstack/react-start/server-entry";

import { supportSocket } from "@/modules/support/support-sockets.server";
import { inOneRequest } from "@/modules/system/kept-data/kept-data.server";
import { maintenanceRedirect } from "@/modules/system/site/maintenance";
import { workerHandlers } from "@/worker";
import type { WorkerHandler } from "@/worker";

// Wrangler binds each Durable Object by its class name, so this module must export it.
export {
  AssistantBudget,
  CheckoutRelease,
  Conversation,
  CustomerCheckouts,
  Inbox,
  PaymentSettlement,
  PieceHold,
} from "@/worker/dos";

const app = createServerEntry({
  fetch: async (request, opts) =>
    await inOneRequest(async () => await handler.fetch(request, opts)),
});

export default {
  // Workers passes `env` and `ctx` as further arguments, which aren't Start's request options
  fetch: async (request, env) => {
    // `vp dev` always shows the shop, and the maintenance page at its own address
    const redirectTo = import.meta.env.PROD
      ? maintenanceRedirect(new URL(request.url).pathname, env.MAINTENANCE_MODE)
      : null;

    if (redirectTo !== null) {
      // Temporary and never cached, so the shop is back as soon as the setting changes
      return new Response(null, {
        status: 302,
        headers: { location: redirectTo, "cache-control": "no-store" },
      });
    }

    return (await supportSocket(request)) ?? (await app.fetch(request));
  },
  ...workerHandlers,
} satisfies WorkerHandler;
