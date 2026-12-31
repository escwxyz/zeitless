import { CLOSED, goodbye, PING, PONG } from "./live-socket.schema";

/** Longer than a browser lets a tab in the background sleep between two timers. */
const PING_EVERY_MS = 30_000;
const SLOWEST_RETRY_MS = 30_000;

const GONE: readonly number[] = Object.values(CLOSED);

export interface LiveSocketOptions {
  open: () => WebSocket;
  onMessage: (data: string) => void;
  /** Also called after every reconnect. */
  onOpen?: () => void;
  onLost?: () => void;
  /** It was closed for good: what it was for is gone, or not for this browser. */
  onGone?: () => void;
  signal: AbortSignal;
}

/**
 * A WebSocket that connects again whenever it is lost, until the signal aborts. It pings, which
 * finds connections that died without closing, such as after a laptop slept. `send` drops what it
 * is given while there is no connection.
 */
export function liveSocket({
  open,
  onMessage,
  onOpen,
  onLost,
  onGone,
  signal,
}: LiveSocketOptions) {
  let socket: WebSocket | null = null;
  let failures = 0;
  let isAnswered = true;
  let retry: ReturnType<typeof setTimeout> | undefined;

  const opened = () => {
    failures = 0;
    onOpen?.();
  };

  function connect() {
    clearTimeout(retry);

    const current = open();
    const over = new AbortController();
    const until = { signal: over.signal };
    socket = current;
    isAnswered = true;

    const lose = (code: number) => {
      over.abort();
      socket = null;

      if (signal.aborted) {
        return;
      }

      if (GONE.includes(code)) {
        onGone?.();

        return;
      }

      onLost?.();
      // Spread out, so a deploy doesn't bring every browser back in the same instant
      const wait = Math.min(1000 * 2 ** failures, SLOWEST_RETRY_MS);
      failures += 1;
      retry = setTimeout(connect, wait * (0.5 + Math.random() / 2));
    };

    const ping = setInterval(() => {
      if (current.readyState !== WebSocket.OPEN) {
        return;
      }

      if (isAnswered) {
        isAnswered = false;
        current.send(PING);
      } else {
        current.close();
        lose(1006);
      }
    }, PING_EVERY_MS);

    over.signal.addEventListener("abort", () => {
      clearInterval(ping);
    });

    current.addEventListener("open", opened, until);
    current.addEventListener(
      "message",
      ({ data }) => {
        isAnswered = true;

        if (data === PONG) {
          return;
        }

        const text = String(data);
        const last = goodbye.safeParse(JSON.parse(text));

        if (last.success) {
          current.close();
          lose(last.data.code);
        } else {
          onMessage(text);
        }
      },
      until
    );
    current.addEventListener(
      "close",
      ({ code }) => {
        lose(code);
      },
      until
    );
    signal.addEventListener(
      "abort",
      () => {
        over.abort();
        current.close();
      },
      until
    );

    if (current.readyState === WebSocket.OPEN) {
      opened();
    }
  }

  connect();
  signal.addEventListener("abort", () => {
    clearTimeout(retry);
  });

  return {
    /** Whether it could be sent. */
    send(data: string): boolean {
      if (socket?.readyState !== WebSocket.OPEN) {
        return false;
      }

      socket.send(data);

      return true;
    },
  };
}
