import type { StreamChunk } from "@tanstack/ai";
import { z } from "zod";

import { MINUTE_MS } from "@/lib/clock";

import type {
  StaffView,
  VisitorView,
} from "./conversations/conversation.schema";
import type { InboxFrame } from "./inbox/inbox.schema";
import { CHECK_AGAIN, PING, PONG } from "./live-socket.schema";
import type { Goodbye } from "./live-socket.schema";

/** Everything the shop sends to a browser. */
type ServerFrame =
  | StreamChunk
  | InboxFrame
  | { type: "view"; view: StaffView | VisitorView };

/** How long a WebSocket is trusted to be from whoever opened it, before it has to be reopened. */
const TRUSTED_FOR_MS = 15 * MINUTE_MS;

/** A browser pings twice a minute, or once while its tab is in the background. */
const SILENT_AFTER_MS = 3 * MINUTE_MS;

/** Survives hibernation, so it holds all there is to know about who is on the other end. */
const holder = z.object({
  openedAt: z.number(),
  /** The Customer's session, if they were signed in. */
  sessionId: z.string().nullable(),
  /** Their internet connection, which is known for as long as they are here and stored nowhere. */
  network: z.string().nullable(),
});

const holderOf = (socket: WebSocket) =>
  holder.parse(socket.deserializeAttachment());

/** One that was just accepted isn't open yet, but takes messages already. */
const isOpen = ({ readyState }: WebSocket) =>
  readyState !== WebSocket.CLOSING && readyState !== WebSocket.CLOSED;

function end(socket: WebSocket, code: number) {
  socket.send(JSON.stringify({ type: "goodbye", code } satisfies Goodbye));
  socket.close(code);
}

function send(sockets: WebSocket[], frame: ServerFrame) {
  const data = JSON.stringify(frame);

  for (const socket of sockets) {
    if (Date.now() - holderOf(socket).openedAt < TRUSTED_FOR_MS) {
      socket.send(data);
    } else {
      // It connects again on its own, which checks who is asking
      end(socket, CHECK_AGAIN);
    }
  }
}

/** The WebSockets of a Durable Object, which may sleep between two messages. */
export function liveSockets<Role extends string>(ctx: DurableObjectState) {
  ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));

  const open = (role?: Role) => ctx.getWebSockets(role).filter(isOpen);

  return {
    open,
    isOpen,

    /** Accepts a WebSocket. Whoever forwarded the request has checked who is asking. */
    accept(
      role: Role,
      {
        network = null,
        sessionId = null,
      }: { network?: string | null; sessionId?: string | null } = {}
    ) {
      const { 0: client, 1: socket } = new WebSocketPair();
      ctx.acceptWebSocket(socket, [role]);
      socket.serializeAttachment({
        openedAt: Date.now(),
        sessionId,
        network,
      } satisfies z.infer<typeof holder>);

      return {
        socket,
        response: new Response(null, { status: 101, webSocket: client }),
      };
    },

    send,
    end,

    /** Whether anyone in this role is really there: a closed laptop doesn't say goodbye. */
    isAnyone: (role: Role) =>
      open(role).some((socket) => {
        const heardAt =
          ctx.getWebSocketAutoResponseTimestamp(socket)?.getTime() ??
          holderOf(socket).openedAt;

        return Date.now() - heardAt < SILENT_AFTER_MS;
      }),

    /** The internet connection of whoever is here in this role, if anyone is. */
    network(role: Role) {
      const [socket] = open(role);

      return socket === undefined ? null : holderOf(socket).network;
    },

    /** Answers a browser that closed its WebSocket, which waits for this to connect again. */
    hangUp(socket: WebSocket) {
      socket.close();
    },

    close(code: number, isMeant: (sessionId: string | null) => boolean) {
      for (const socket of open()) {
        if (isMeant(holderOf(socket).sessionId)) {
          end(socket, code);
        }
      }
    },
  };
}
