import { DurableObject } from "cloudflare:workers";

import { coalesce } from "@/lib/coalesce";
import { shopPayload } from "@/lib/payload.server";
import { liveSockets } from "@/modules/support/live-sockets.server";

import type { InboxAlert, InboxFrame } from "./inbox.schema";
import { inboxEntries } from "./inbox.server";

/** Which Staff have the admin panel open, and the list of Conversations they all see. It stores nothing itself. */
export class Inbox extends DurableObject<Env> {
  private readonly sockets = liveSockets<"staff">(this.ctx);

  /** One read serves all changes made before it began. */
  private readonly publish = coalesce(async () => {
    if (this.sockets.open().length > 0) {
      const entries = await inboxEntries(await shopPayload());
      this.sockets.send(this.sockets.open(), {
        type: "list",
        entries,
      } satisfies InboxFrame);
    }
  });

  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected a WebSocket", { status: 426 });
    }

    const { response } = this.sockets.accept("staff");
    await this.changed();

    return response;
  }

  override webSocketClose(socket: WebSocket): void {
    this.sockets.hangUp(socket);
  }

  /** Whether any Staff would notice a Staff Request now. */
  isStaffed(): boolean {
    return this.sockets.isAnyone("staff");
  }

  /** Shows everyone the list as it is now. */
  async changed(): Promise<void> {
    await this.publish();
  }

  alert(alert: InboxAlert): void {
    this.sockets.send(this.sockets.open(), {
      type: "alert",
      alert,
    } satisfies InboxFrame);
  }
}
