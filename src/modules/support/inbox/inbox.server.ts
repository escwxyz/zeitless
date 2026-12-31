import { env } from "cloudflare:workers";
import type { BasePayload } from "payload";
import { z } from "zod";

import { DAY_MS } from "@/lib/clock";
import { staffMember } from "@/modules/support/conversations/conversation.schema";
import { inTheEu } from "@/modules/support/jurisdiction.server";
import { supportDeps } from "@/modules/support/runtime.server";
import { asSupport } from "@/modules/support/support.access";
import type { Conversation } from "@/payload-types";

import type { InboxEntry } from "./inbox.schema";

/** The one inbox all Staff share. */
export const theInbox = () => inTheEu(env.INBOX).getByName("inbox");

const MAX_ENTRIES = 200;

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

/**
 * What the inbox lists: whoever is with Staff or waits for them, and whom the Assistant answered in
 * the last day. The admin's list of Conversations has the others.
 */
export async function inboxEntries(
  payload: BasePayload
): Promise<InboxEntry[]> {
  const aDayAgo = new Date(supportDeps().clock.now().getTime() - DAY_MS);

  const { docs } = await payload.find({
    collection: "conversations",
    where: {
      or: [
        { status: { in: ["waiting", "staff"] } },
        {
          and: [
            { status: { equals: "assistant" } },
            { lastMessageAt: { greater_than: aDayAgo.toISOString() } },
          ],
        },
      ],
    },
    // "waiting", then "staff", then "assistant", so the limit never leaves out who waits
    sort: ["-status", "-lastMessageAt"],
    depth: 1,
    limit: MAX_ENTRIES,
    pagination: false,
    ...asSupport,
  });

  return docs.map(entry).toSorted(byUrgency);
}
