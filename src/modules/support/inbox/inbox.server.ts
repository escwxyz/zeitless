import { env } from "cloudflare:workers";
import type { BasePayload } from "payload";
import { z } from "zod";

import { staffMember } from "@/modules/support/conversations/conversation.schema";
import { inTheEu } from "@/modules/support/jurisdiction.server";
import { asSupport } from "@/modules/support/support.access";
import type { Conversation } from "@/payload-types";

import type { InboxEntry } from "./inbox.schema";

/** The one inbox all Staff share. */
export const theInbox = () => inTheEu(env.INBOX).getByName("inbox");

const MAX_OPEN = 200;
const MAX_CLOSED = 20;

const ORDER = { waiting: 0, staff: 1, assistant: 2, closed: 3 };

const time = (date: string | null | undefined) =>
  date === null || date === undefined ? null : new Date(date).getTime();

const named = z.object({ name: z.string().min(1) });

function entry(conversation: Conversation): InboxEntry {
  // Populated, unless there is none or it was deleted
  const account = named.safeParse(conversation.account);
  const staff = staffMember.safeParse(conversation.staff);

  return {
    id: conversation.id,
    status: conversation.status,
    visitor: account.data?.name ?? conversation.email ?? null,
    staff: staff.data ?? null,
    waitingSince: time(conversation.waitingSince),
    late: conversation.late,
    lastMessageAt: new Date(conversation.lastMessageAt).getTime(),
  };
}

/** Whoever has waited longest comes first, then whoever wrote last. */
const byUrgency = (a: InboxEntry, b: InboxEntry) =>
  ORDER[a.status] - ORDER[b.status] ||
  (a.status === "waiting"
    ? (a.waitingSince ?? 0) - (b.waitingSince ?? 0)
    : b.lastMessageAt - a.lastMessageAt);

/** What the inbox lists: every open Conversation, and those closed last. */
export async function inboxEntries(
  payload: BasePayload
): Promise<InboxEntry[]> {
  const [open, closed] = await Promise.all(
    [
      { operator: "not_equals" as const, limit: MAX_OPEN },
      { operator: "equals" as const, limit: MAX_CLOSED },
    ].map(
      async ({ operator, limit }) =>
        await payload.find({
          collection: "conversations",
          where: { status: { [operator]: "closed" } },
          sort: "-lastMessageAt",
          depth: 1,
          limit,
          pagination: false,
          ...asSupport,
        })
    )
  );

  return [...open.docs, ...closed.docs].map(entry).toSorted(byUrgency);
}
