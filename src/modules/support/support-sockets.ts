const root = "/api/support/";

/** Where the chat's WebSockets are. `src/server.ts` answers them before anything else does. */
export const SOCKETS = {
  root,
  visitor: `${root}chat`,
  inbox: `${root}inbox`,
  staff: (conversationId: string) => `${root}conversations/${conversationId}`,
} as const;
