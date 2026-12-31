import { parseCookies } from "payload";

import { shopPayload } from "@/lib/payload.server";
import { getAuth } from "@/modules/system/auth/auth.server";
import { hasRole, STAFF_ROLES } from "@/modules/system/auth/roles";

import {
  CHAT_COOKIE,
  visitorConversation,
} from "./conversations/conversation-access.server";
import { conversationOf } from "./conversations/conversation.server";
import { networkOf } from "./conversations/network";
import { theInbox } from "./inbox/inbox.server";
import { CLOSED } from "./live-socket.schema";
import { SOCKETS } from "./support-sockets";

/** Browsers can't read why a WebSocket was refused, so it opens and then closes with the reason. */
function refuse(): Response {
  const { 0: client, 1: socket } = new WebSocketPair();
  socket.accept();
  socket.close(CLOSED.gone, "Not available");

  return new Response(null, { status: 101, webSocket: client });
}

// Not the visitor's own request, so nothing they send can pass for what was checked here
const forward = (path: string) =>
  new Request(new URL(path, "https://support.internal"), {
    headers: { Upgrade: "websocket" },
  });

async function openVisitorChat({ headers }: Request): Promise<Response> {
  const [payload, session] = await Promise.all([
    shopPayload(),
    getAuth().api.getSession({ headers, query: { disableRefresh: true } }),
  ]);

  const id = await visitorConversation(payload, {
    token: parseCookies(headers).get(CHAT_COOKIE) ?? null,
    account: session === null ? null : session.user,
  });

  if (id === null) {
    return refuse();
  }

  const network = networkOf(headers.get("cf-connecting-ip"));

  const query = new URLSearchParams({
    ...(session !== null && {
      account: session.user.id,
      session: session.session.id,
    }),
    ...(network !== null && { network }),
  });

  return await conversationOf(id).fetch(forward(`/visitor?${query}`));
}

async function openForStaff(
  { headers }: Request,
  open: () => Promise<Response>
): Promise<Response> {
  const payload = await shopPayload();
  const { user } = await payload.auth({ headers, canSetHeaders: false });

  return hasRole(user, ...STAFF_ROLES) ? await open() : refuse();
}

/** Answers requests for the chat's WebSockets, or `null` for any other request. */
export async function supportSocket(
  request: Request
): Promise<Response | null> {
  const { origin, pathname } = new URL(request.url);

  if (!pathname.startsWith(SOCKETS.root)) {
    return null;
  }

  if (request.headers.get("Upgrade") !== "websocket") {
    return new Response("Expected a WebSocket", { status: 426 });
  }

  // Browsers send cookies with a WebSocket whichever site opens it
  if (request.headers.get("Origin") !== origin) {
    return new Response("Wrong origin", { status: 403 });
  }

  if (pathname === SOCKETS.visitor) {
    return await openVisitorChat(request);
  }

  if (pathname === SOCKETS.inbox) {
    return await openForStaff(
      request,
      async () => await theInbox().fetch(forward("/"))
    );
  }

  const id = pathname.slice(SOCKETS.staff("").length);

  return await openForStaff(request, async () => {
    const response = await conversationOf(id).fetch(forward("/staff"));

    return response.status === 404 ? refuse() : response;
  });
}
