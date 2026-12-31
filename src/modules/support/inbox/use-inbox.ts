import { useEffect, useEffectEvent, useState } from "react";

import { liveSocket } from "@/modules/support/live-socket";
import { SOCKETS } from "@/modules/support/support-sockets";

import { inboxFrame } from "./inbox.schema";
import type { InboxAlert, InboxEntry } from "./inbox.schema";

export type InboxConnection = "connected" | "lost" | "signed-out";

/** The live list of Conversations. While a page has it, visitors are told someone is there. */
export function useInbox(onAlert: (alert: InboxAlert) => void) {
  const [entries, setEntries] = useState<InboxEntry[] | null>(null);

  const [state, setState] = useState<InboxConnection>("connected");

  const alerted = useEffectEvent(onAlert);

  useEffect(() => {
    const over = new AbortController();

    liveSocket({
      open: () =>
        new WebSocket(
          new URL(SOCKETS.inbox, window.location.href.replace(/^http/u, "ws"))
        ),
      signal: over.signal,
      onOpen: () => {
        setState("connected");
      },
      onLost: () => {
        setState("lost");
      },
      onGone: () => {
        setState("signed-out");
      },
      onMessage: (data) => {
        const frame = inboxFrame.parse(JSON.parse(data));

        if (frame.type === "list") {
          setEntries(frame.entries);
        } else {
          alerted(frame.alert);
        }
      },
    });

    return () => {
      over.abort();
    };
  }, []);

  return { entries, state };
}
