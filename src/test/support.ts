import { ChatClient } from "@tanstack/ai-client";
import { runDurableObjectAlarm } from "cloudflare:test";
import { getPayload } from "payload";
import { z } from "zod";

import { MINUTE_MS } from "@/lib/clock";
import { newToken } from "@/lib/tokens";
import type { Assistant } from "@/modules/support/assistant/assistant.port";
import { overrideAssistant } from "@/modules/support/assistant/runtime.server";
import { conversationConnection } from "@/modules/support/conversations/conversation-connection";
import type { AccountHolder } from "@/modules/support/conversations/conversation-state";
import {
  staffView,
  visitorView,
} from "@/modules/support/conversations/conversation.schema";
import type {
  StaffMember,
  StaffView,
  VisitorView,
} from "@/modules/support/conversations/conversation.schema";
import { conversationOf } from "@/modules/support/conversations/conversation.server";
import { inboxFrame } from "@/modules/support/inbox/inbox.schema";
import type { InboxFrame } from "@/modules/support/inbox/inbox.schema";
import { theInbox } from "@/modules/support/inbox/inbox.server";
import { overrideSupportDeps } from "@/modules/support/runtime.server";
import { asSupport } from "@/modules/support/support.access";
import type { EmailMessage } from "@/modules/system/notifications/email-message";
import config from "@/payload.config";

import { fakeClock } from "./shop";

export const ALERTS_TO = "inbox@shop.test";

const staffFrame = z.object({ type: z.literal("view"), view: staffView });

const UPGRADE = { headers: { Upgrade: "websocket" } };

async function dial(
  target: Pick<Fetcher, "fetch">,
  path: string
): Promise<WebSocket> {
  const { status, webSocket } = await target.fetch(
    `https://support.test${path}`,
    UPGRADE
  );

  if (!webSocket) {
    throw new Error(`No WebSocket, but ${status}`);
  }

  return webSocket;
}

/** The support module with a clock to move and its emails to read. */
export async function openSupport() {
  const payload = await getPayload({ config });
  // Real time, moved forward: Durable Objects run alarms by the real clock
  const clock = fakeClock(new Date().toISOString());
  const emails: EmailMessage[] = [];

  overrideAssistant(null);
  overrideSupportDeps({
    clock,
    notifications: {
      send: async (message) => {
        emails.push(message);
        await Promise.resolve();
      },
    },
  });

  await payload.updateGlobal({
    slug: "chat-settings",
    data: { enabled: true, alertEmail: ALERTS_TO },
    ...asSupport,
  });

  return { clock, emails, payload };
}

export type Support = Awaited<ReturnType<typeof openSupport>>;

export async function hireStaff(
  { payload }: Pick<Support, "payload">,
  name: string
): Promise<StaffMember> {
  const { id } = await payload.create({
    collection: "users",
    data: {
      name,
      email: `${crypto.randomUUID()}@shop.test`,
      password: "correct horse battery staple",
      role: "editor",
    },
    ...asSupport,
  });

  return { id, name };
}

export async function openAccount(
  { payload }: Pick<Support, "payload">,
  name = "Sam Sample"
): Promise<AccountHolder> {
  const email = `${crypto.randomUUID()}@customer.test`;

  const { id } = await payload.create({
    collection: "customers",
    data: { name, email, emailVerified: true },
    ...asSupport,
  });

  return { id, email, name };
}

/** A visitor's first message. */
export async function begin(
  text: string,
  account: AccountHolder | null = null
) {
  const id = crypto.randomUUID();
  const token = newToken();
  const conversation = conversationOf(id);

  await conversation.start({
    id,
    token,
    account,
    message: { id: crypto.randomUUID(), text },
    page: "/shop",
  });

  return { conversation, id, token };
}

/** A visitor's chat: the real client, over a real WebSocket to the Conversation. */
export async function visit(id: string, sessionId?: string) {
  const conversation = conversationOf(id);
  const path = `/visitor${sessionId === undefined ? "" : `?session=${sessionId}`}`;
  const sockets = [await dial(conversation, path)];
  const views: VisitorView[] = [];
  let isGone = false;
  let isConnected = false;
  let dialed = 0;

  const { act, connection } = conversationConnection({
    open: () => {
      const socket = sockets[dialed];
      dialed += 1;

      if (socket === undefined) {
        throw new Error("Line up another WebSocket first");
      }

      socket.accept();

      return socket;
    },
    view: visitorView,
    onView: (view) => {
      views.push(view);
    },
    onConnected: (connected) => {
      isConnected = connected;
    },
    onGone: () => {
      isGone = true;
    },
  });

  const client = new ChatClient({ threadId: id, connection });

  client.subscribe();

  return {
    act,
    client,
    isConnected: () => isConnected,
    isGone: () => isGone,
    view: () => views.at(-1),
    /** Prepares the WebSocket the client opens once it loses the current one. */
    lineUp: async () => {
      sockets.push(await dial(conversation, path));
    },
    drop: () => {
      sockets[dialed - 1]?.close();
    },
    shown: () =>
      client.getMessages().map(({ role, name, parts }) => ({
        role,
        ...(name !== undefined && { name }),
        text: parts
          .map((part) => (part.type === "text" ? part.content : ""))
          .join(""),
      })),
  };
}

/** What Staff see beside a Conversation. */
export async function watch(id: string) {
  const socket = await dial(conversationOf(id), "/staff");
  const views: StaffView[] = [];

  socket.addEventListener("message", ({ data }) => {
    const frame = staffFrame.safeParse(JSON.parse(String(data)));

    if (frame.success) {
      views.push(frame.data.view);
    }
  });
  socket.accept();

  return { view: () => views.at(-1) };
}

/** A member of Staff with the inbox open. */
export async function openInbox() {
  const socket = await dial(theInbox(), "/");
  const frames: InboxFrame[] = [];

  socket.addEventListener("message", ({ data }) => {
    frames.push(inboxFrame.parse(JSON.parse(String(data))));
  });
  socket.accept();

  return {
    entries: () =>
      frames.findLast((frame) => frame.type === "list")?.entries ?? [],
    alerts: () =>
      frames.flatMap((frame) => (frame.type === "alert" ? [frame.alert] : [])),
    close: () => {
      socket.close();
    },
  };
}

/** Moves time forward and lets the Conversation do what is due by then. */
export async function pass({ clock }: Support, id: string, minutes: number) {
  clock.advance(minutes * MINUTE_MS);
  await runDurableObjectAlarm(conversationOf(id));
}

export const answering = (...deltas: string[]): Assistant => ({
  async *answer() {
    for (const delta of deltas) {
      yield { type: "text", delta };
    }
  },
});
