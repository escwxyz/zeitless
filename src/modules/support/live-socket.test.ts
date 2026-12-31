import { describe, expect, it, vi } from "vite-plus/test";

import { liveSocket } from "./live-socket";
import { CLOSED } from "./live-socket.schema";

describe("A live WebSocket", () => {
  it("is over at the shop's goodbye, however long the close takes", async () => {
    const { 0: client, 1: server } = new WebSocketPair();
    const over = new AbortController();
    const onGone = vi.fn<() => void>();
    const onMessage = vi.fn<(data: string) => void>();
    const onHungUp = vi.fn<() => void>();

    server.addEventListener("close", onHungUp);
    liveSocket({
      open: () => client,
      onMessage,
      onGone,
      signal: over.signal,
    });

    server.accept();
    client.accept();
    server.send(JSON.stringify({ type: "goodbye", code: CLOSED.gone }));

    await vi.waitFor(() => {
      expect(onHungUp).toHaveBeenCalledOnce();
    });

    expect(onGone).toHaveBeenCalledOnce();
    expect(onMessage).not.toHaveBeenCalled();

    over.abort();
  });
});
