import type { BasePayload } from "payload";

import { newToken } from "@/lib/tokens";

import type { AccountHolder } from "./conversation-state";
import type { VisitorMessage, VisitorPlace } from "./conversation.schema";
import { conversationOf } from "./conversation.server";
import { findByAccount, findByToken } from "./conversations.server";

/** Holds the token of the browser's Conversation. Needed for the chat, so it asks no consent. */
export const CHAT_COOKIE = "chat";

/** Who is asking: what their browser holds, and whose Account it is signed in to. */
export interface Visitor {
  token: string | null;
  account: AccountHolder | null;
}

/**
 * The ID of the Conversation a visitor may open, if any. The token alone opens one only until it
 * belongs to an Account; from then on that Account has to be signed in. A Customer finds their
 * latest one again in any browser.
 */
export async function visitorConversation(
  payload: BasePayload,
  { token, account }: Visitor
): Promise<string | null> {
  const held = token === null ? null : await findByToken(payload, token);

  // The Conversation itself knows whose it is. What D1 says about that can be out of date.
  if (held !== null && (await conversationOf(held.id).admit(account))) {
    return held.id;
  }

  if (account === null) {
    return null;
  }

  const [latest] = await findByAccount(payload, account.id);

  return latest?.id ?? null;
}

/** Starts a Conversation, resolving to the token that opens it. */
export async function startConversation({
  account,
  message,
  network,
  place,
}: {
  account: AccountHolder | null;
  message: VisitorMessage;
  network: string | null;
  place: VisitorPlace;
}): Promise<string> {
  const id = crypto.randomUUID();
  const token = newToken();
  await conversationOf(id).start({
    id,
    token,
    account,
    message,
    network,
    place,
  });

  return token;
}

/** What a private link from an email leads to. */
export async function openLink(
  payload: BasePayload,
  token: string,
  account: AccountHolder | null
): Promise<"open" | "sign-in" | "gone"> {
  const linked = await findByToken(payload, token);

  if (linked === null) {
    return "gone";
  }

  if (linked.accountId === null || linked.accountId === account?.id) {
    return "open";
  }

  return account === null ? "sign-in" : "gone";
}

/** Closes the chat in every tab of a browser that signed out. */
export async function endChatSession(
  payload: BasePayload,
  accountId: string,
  sessionId: string
): Promise<void> {
  const conversations = await findByAccount(payload, accountId);

  await Promise.all(
    conversations.map(async ({ id }) => {
      await conversationOf(id).closeSession(sessionId);
    })
  );
}

/** Tells every Conversation of an Account about its new name or email address. */
export async function updateAccountHolder(
  payload: BasePayload,
  { id, email, name }: AccountHolder
): Promise<void> {
  const conversations = await findByAccount(payload, id);

  await Promise.all(
    conversations.map(async (conversation) => {
      await conversationOf(conversation.id).admit({ id, email, name });
    })
  );
}

/** Deletes every Conversation of an Account that is being deleted. */
export async function eraseConversations(
  payload: BasePayload,
  accountId: string
): Promise<void> {
  const conversations = await findByAccount(payload, accountId);

  await Promise.all(
    conversations.map(async ({ id }) => {
      await conversationOf(id).erase();
    })
  );
}
