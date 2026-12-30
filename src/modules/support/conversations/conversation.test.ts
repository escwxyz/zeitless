import { ChatClient } from "@tanstack/ai-client";
import { evictDurableObject } from "cloudflare:test";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import type { Assistant } from "@/modules/support/assistant/assistant.port";
import { overrideAssistant } from "@/modules/support/assistant/runtime.server";

import { conversationConnection } from "./conversation-connection";
import { conversationOf } from "./conversation.server";

const answering = (...deltas: string[]): Assistant => ({
  async *answer() {
    for (const delta of deltas) {
      yield { type: "text", delta };
    }
  },
});

/** A visitor's chat: the real client, over a real WebSocket to the Conversation. */
async function visit(id: string) {
  const conversation = conversationOf(id);

  const { webSocket } = await conversation.fetch("https://shop.test/", {
    headers: { Upgrade: "websocket" },
  });

  if (!webSocket) {
    throw new Error("No WebSocket");
  }

  const client = new ChatClient({
    threadId: id,
    connection: conversationConnection(() => {
      webSocket.accept();

      return webSocket;
    }),
  });

  client.subscribe();

  const shown = () =>
    client.getMessages().map(({ role, name, parts }) => ({
      role,
      ...(name !== undefined && { name }),
      text: parts
        .map((part) => (part.type === "text" ? part.content : ""))
        .join(""),
    }));

  return { client, conversation, shown };
}

describe("Conversation", () => {
  afterEach(() => {
    overrideAssistant(undefined);
  });

  it("streams the Assistant's answer to the visitor's chat", async () => {
    overrideAssistant(answering("It is ", "58 cm wide."));
    const { client, shown } = await visit("answer");

    await client.sendMessage("How wide is it?");

    expect(shown()).toStrictEqual([
      { role: "user", text: "How wide is it?" },
      { role: "assistant", text: "It is 58 cm wide." },
    ]);
  });

  it("shows what Staff write without the visitor asking, also after it has slept", async () => {
    const { conversation, shown } = await visit("sleep");

    await conversation.say("Jie", "Hello!");
    await vi.waitFor(() => {
      expect(shown()).toStrictEqual([
        { role: "assistant", name: "Jie", text: "Hello!" },
      ]);
    });

    await evictDurableObject(conversation);
    await conversation.say("Jie", "Still there?");

    await vi.waitFor(() => {
      expect(shown()).toHaveLength(2);
    });
  });

  it("answers a visitor after it has slept, knowing what was said before", async () => {
    const answer = vi.fn<Assistant["answer"]>(answering("Yes.").answer);
    overrideAssistant({ answer });
    const { client, conversation, shown } = await visit("remember");

    await conversation.say("Jie", "It is wool.");
    await evictDurableObject(conversation);
    await client.sendMessage("Really?");

    expect(shown()).toHaveLength(3);
    expect(answer.mock.calls[0][0].turns).toMatchObject([
      { author: "staff", text: "It is wool." },
      { author: "visitor", text: "Really?" },
    ]);
  });

  it("shows the Conversation to a browser that opens it again", async () => {
    overrideAssistant(answering("Yes."));
    const first = await visit("again");
    await first.client.sendMessage("Is it wool?");

    const { shown } = await visit("again");

    await vi.waitFor(() => {
      expect(shown()).toStrictEqual(first.shown());
    });
  });

  it("tells the visitor when the Assistant fails, and keeps their message", async () => {
    const logged = vi.spyOn(console, "error").mockReturnValue();
    overrideAssistant({
      answer() {
        throw new Error("Out of order");
      },
    });
    const { client, shown } = await visit("failure");

    await client.sendMessage("Hello?");

    expect(client.getError()?.message).toBe("The Assistant could not answer.");
    expect(shown()).toContainEqual({ role: "user", text: "Hello?" });
    expect(logged).toHaveBeenCalledWith(expect.any(String), "Error");

    logged.mockRestore();
  });

  it("closes a WebSocket that sends anything else", async () => {
    const { webSocket } = await conversationOf("odd").fetch(
      "https://shop.test/",
      { headers: { Upgrade: "websocket" } }
    );

    const closed = vi.fn<(event: CloseEvent) => void>();
    webSocket?.addEventListener("close", closed);

    webSocket?.accept();
    webSocket?.send(JSON.stringify({ type: "message", message: {} }));

    await vi.waitFor(() => {
      expect(closed.mock.calls[0]?.[0].code).toBe(1008);
    });
  });
});
