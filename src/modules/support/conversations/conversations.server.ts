import type { BasePayload } from "payload";

import { relationId } from "@/lib/relations";
import { hashToken } from "@/lib/tokens";
import { asSupport } from "@/modules/support/support.access";
import type { Conversation } from "@/payload-types";

import type { ConversationState } from "./conversation-state";
import { replyAddress } from "./conversation-state";

const date = (at: number | null) =>
  at === null ? null : new Date(at).toISOString();

const summaryOf = (state: ConversationState) => ({
  status: state.status,
  account: state.account?.id ?? null,
  email: replyAddress(state),
  staff: state.staff?.id ?? null,
  waitingSince: date(state.waitingSince),
  late: state.late,
  lastMessageAt: new Date(state.lastMessageAt).toISOString(),
});

export async function createSummary(
  payload: BasePayload,
  state: ConversationState
): Promise<void> {
  await payload.create({
    collection: "conversations",
    data: {
      id: state.id,
      tokenHash: await hashToken(state.token),
      ...summaryOf(state),
    },
    depth: 0,
    ...asSupport,
  });
}

export async function saveSummary(
  payload: BasePayload,
  state: ConversationState
): Promise<void> {
  await payload.update({
    collection: "conversations",
    where: { id: { equals: state.id } },
    data: summaryOf(state),
    depth: 0,
    ...asSupport,
  });
}

export async function deleteSummary(
  payload: BasePayload,
  id: string
): Promise<void> {
  await payload.delete({
    collection: "conversations",
    where: { id: { equals: id } },
    ...asSupport,
  });
}

const view = ({ id, account }: Conversation) => ({
  id,
  accountId: relationId(account) ?? null,
});

export async function findByToken(payload: BasePayload, token: string) {
  const { docs } = await payload.find({
    collection: "conversations",
    where: { tokenHash: { equals: await hashToken(token) } },
    depth: 0,
    limit: 1,
    ...asSupport,
  });

  return docs[0] === undefined ? null : view(docs[0]);
}

/** Every Conversation of an Account, the latest first. */
export async function findByAccount(payload: BasePayload, accountId: string) {
  const { docs } = await payload.find({
    collection: "conversations",
    where: { account: { equals: accountId } },
    depth: 0,
    sort: "-lastMessageAt",
    pagination: false,
    ...asSupport,
  });

  return docs.map(view);
}
