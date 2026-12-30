import {
  getCookie,
  getRequestHeader,
  getRequestHeaders,
  setCookie,
} from "@tanstack/react-start/server";

import { DAY_MS } from "@/lib/clock";
import { getAuth } from "@/modules/system/auth/auth.server";

import { CHAT_COOKIE } from "./conversation-access.server";
import type { Visitor } from "./conversation-access.server";
import { KEPT_FOR_MS } from "./conversation-state";
import { networkOf } from "./network";

/** Who called the current server function. */
export async function currentVisitor(): Promise<Visitor> {
  const session = await getAuth().api.getSession({
    headers: getRequestHeaders(),
  });

  return {
    token: getCookie(CHAT_COOKIE) ?? null,
    account: session === null ? null : session.user,
  };
}

/** The internet connection the current server function was called over. */
export const currentNetwork = () =>
  networkOf(getRequestHeader("cf-connecting-ip"));

/** Whether this browser started a Conversation. It may be deleted by now. */
export const holdsChat = () => getCookie(CHAT_COOKIE) !== undefined;

/** Has this browser hold a Conversation for as long as the shop keeps it. */
export function holdChat(token: string) {
  setCookie(CHAT_COOKIE, token, {
    path: "/",
    maxAge: (KEPT_FOR_MS / DAY_MS) * 24 * 60 * 60,
    sameSite: "lax",
    secure: true,
    httpOnly: true,
  });
}
