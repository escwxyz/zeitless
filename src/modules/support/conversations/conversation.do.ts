import type { StreamChunk } from "@tanstack/ai";
import { EventType } from "@tanstack/ai/client";
import { DurableObject } from "cloudflare:workers";

import { getAssistant } from "@/modules/support/assistant/runtime.server";

import { storedMessage, visitorFrame } from "./conversation.schema";
import type { StoredMessage, VisitorFrame } from "./conversation.schema";

/** A visitor's message, or nothing if it is anything else. */
async function readFrame(
  data: ArrayBuffer | string
): Promise<VisitorFrame | undefined> {
  try {
    return visitorFrame.parse(await new Response(data).json());
  } catch {
    return undefined;
  }
}

/**
 * One Conversation: its messages, and the WebSockets of everyone in it. Everything said goes
 * through here, whoever says it (ADR 0011). The sockets hibernate, so nothing the object needs
 * later may only be in memory.
 */
export class Conversation extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);

    ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS messages (
        position INTEGER PRIMARY KEY AUTOINCREMENT,
        id TEXT NOT NULL UNIQUE,
        author TEXT NOT NULL,
        name TEXT,
        text TEXT NOT NULL
      )
    `);
  }

  /** Opens a WebSocket. Whoever forwards the request has checked who is asking. */
  override fetch(request: Request): Response {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected a WebSocket", { status: 426 });
    }

    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.send(JSON.stringify(this.snapshot()));

    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(
    socket: WebSocket,
    data: ArrayBuffer | string
  ): Promise<void> {
    const frame = await readFrame(data);

    if (frame === undefined) {
      socket.close(1008, "Unexpected message");

      return;
    }

    const isNew = this.add({
      id: frame.message.id,
      author: "visitor",
      name: null,
      text: frame.message.text,
    });

    // Sent again after a lost connection: it has its answer already
    if (isNew) {
      await this.answer(frame.runId);
    }
  }

  /** Something Staff wrote, which everyone in the Conversation sees at once. */
  say(name: string, text: string): void {
    this.add({ id: crypto.randomUUID(), author: "staff", name, text });
  }

  private async answer(runId: string): Promise<void> {
    const threadId = this.ctx.id.toString();
    const messageId = crypto.randomUUID();
    let text = "";

    this.send({ type: EventType.RUN_STARTED, threadId, runId });
    this.send({
      type: EventType.TEXT_MESSAGE_START,
      messageId,
      role: "assistant",
    });

    try {
      const parts = getAssistant().answer({
        conversationId: threadId,
        turns: this.messages(),
        signal: new AbortController().signal,
      });

      for await (const part of parts) {
        if (part.type === "text") {
          text += part.delta;
          this.send({
            type: EventType.TEXT_MESSAGE_CONTENT,
            messageId,
            delta: part.delta,
          });
        }
      }

      this.send({ type: EventType.TEXT_MESSAGE_END, messageId });
      this.add({ id: messageId, author: "assistant", name: null, text });
      this.send({ type: EventType.RUN_FINISHED, threadId, runId });
    } catch (error) {
      // Without the visitor's words, which the error may quote
      console.error(
        "The Assistant could not answer",
        error instanceof Error ? error.name : "unknown"
      );
      this.send({
        type: EventType.RUN_ERROR,
        message: "The Assistant could not answer.",
        runId,
      });
    }
  }

  /** Stores a message and shows it to everyone, unless it is already there. */
  private add({ id, author, name, text }: StoredMessage): boolean {
    const { rowsWritten } = this.ctx.storage.sql.exec(
      "INSERT INTO messages (id, author, name, text) VALUES (?, ?, ?, ?) ON CONFLICT (id) DO NOTHING",
      id,
      author,
      name,
      text
    );

    const isNew = rowsWritten > 0;

    if (isNew) {
      this.send(this.snapshot());
    }

    return isNew;
  }

  private messages(): StoredMessage[] {
    return this.ctx.storage.sql
      .exec("SELECT id, author, name, text FROM messages ORDER BY position")
      .toArray()
      .map((row) => storedMessage.parse(row));
  }

  /** The whole Conversation. It replaces what a browser shows, so it can be sent at any time. */
  private snapshot(): StreamChunk {
    return {
      type: EventType.MESSAGES_SNAPSHOT,
      messages: this.messages().map(({ id, author, name, text }) =>
        author === "visitor"
          ? { id, role: "user", content: text }
          : {
              id,
              role: "assistant",
              content: text,
              ...(name !== null && { name }),
              metadata: { author },
            }
      ),
    };
  }

  private send(chunk: StreamChunk): void {
    const data = JSON.stringify(chunk);

    for (const socket of this.ctx.getWebSockets()) {
      socket.send(data);
    }
  }
}
