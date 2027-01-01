import type { StreamChunk } from "@tanstack/ai";
import { EventType } from "@tanstack/ai/client";
import { DurableObject } from "cloudflare:workers";
import { z } from "zod";

import { DAY_MS, MINUTE_MS } from "@/lib/clock";
import { coalesce } from "@/lib/coalesce";
import { normalizeEmail } from "@/lib/email";
import { shopPayload } from "@/lib/payload.server";
import type { Spent } from "@/modules/support/assistant/assistant-limits";
import type { Assistant } from "@/modules/support/assistant/assistant.port";
import { theBudget } from "@/modules/support/assistant/budget.server";
import { dayOf } from "@/modules/support/assistant/day";
import {
  getAssistant,
  isAssistantOn,
} from "@/modules/support/assistant/runtime.server";
import { theInbox } from "@/modules/support/inbox/inbox.server";
import { CHECK_AGAIN, CLOSED } from "@/modules/support/live-socket.schema";
import { liveSockets } from "@/modules/support/live-sockets.server";
import { supportDeps } from "@/modules/support/runtime.server";
import { readChatSettings } from "@/modules/support/settings/chat-settings.server";

import {
  deleteAt,
  EMAIL_AFTER_MS,
  lateAt,
  newConversation,
  nextAlarm,
  NOT_WAITING,
  replyAddress,
} from "./conversation-state";
import type { AccountHolder, ConversationState } from "./conversation-state";
import { storedMessage, visitorFrame } from "./conversation.schema";
import type {
  ConversationStatus,
  StaffMember,
  StaffView,
  StoredMessage,
  VisitorAction,
  VisitorFrame,
  VisitorMessage,
  VisitorPlace,
  VisitorView,
} from "./conversation.schema";
import {
  createSummary,
  deleteSummary,
  saveSummary,
} from "./conversations.server";

const STATE = "state";

const MAX_PER_MINUTE = 10;
const MAX_PER_DAY = 200;

const RETRY_MS = MINUTE_MS;

const DELETED = "This Conversation was deleted.";

const count = z.object({ count: z.number() });

/** An answer the Assistant is still writing. */
interface Answer {
  runId: string;
  messageId: string;
  text: string;
  /** The position of the last message it answers. */
  readTo: number;
  lookups: string[];
  stop: AbortController;
}

/** How an answer ended. */
type Outcome =
  | "answered"
  /** Staff took over, or the visitor asked for them. */
  | "interrupted"
  | "failed"
  /** The Assistant is switched off, so Staff have to answer. */
  | "off"
  /** It may not answer yet, and the visitor sees why. */
  | "held";

/** A visitor's frame, or `null` if it is anything else. */
function readFrame(data: ArrayBuffer | string): VisitorFrame | null {
  try {
    return visitorFrame.parse(JSON.parse(z.string().parse(data)));
  } catch {
    return null;
  }
}

/** Does what must not stop the rest when it fails. Resolves to whether it worked. */
async function attempt(
  what: string,
  work: () => Promise<void>
): Promise<boolean> {
  try {
    await work();

    return true;
  } catch (error) {
    // Without the words of the error, which may quote the visitor
    console.error(
      `Could not ${what}`,
      error instanceof Error ? error.name : "unknown"
    );

    return false;
  }
}

const chatMessage = (
  { id, author, name, text, at, interrupted, lookups }: StoredMessage,
  isForStaff: boolean
) => ({
  id,
  role: author === "visitor" ? ("user" as const) : ("assistant" as const),
  content: text,
  ...(name !== null && { name }),
  metadata: {
    author,
    at,
    interrupted,
    ...(isForStaff && { lookups }),
  },
});

const now = () => supportDeps().clock.now().getTime();

async function isInboxStaffed(): Promise<boolean> {
  let isStaffed = false;

  await attempt("ask who of the Staff is there", async () => {
    isStaffed = await theInbox().isStaffed();
  });

  return isStaffed;
}

/**
 * One Conversation: its messages, who may answer, and the WebSockets of everyone in it. Everything
 * said goes through here, whoever says it (ADR 0011). The sockets hibernate, so nothing the object
 * needs later may only be in memory.
 *
 * Methods for Staff resolve to an error to show, or `null`. The caller has checked who they are.
 */
export class Conversation extends DurableObject<Env> {
  private readonly sockets = liveSockets<"visitor" | "staff">(this.ctx);
  private state = this.ctx.storage.kv.get<ConversationState>(STATE) ?? null;
  private answering: Answer | null = null;
  private readonly save = coalesce(async () => {
    await this.writeSummary();
  });

  /** Begins the Conversation with a visitor's first message. */
  async start({
    id,
    token,
    account,
    message,
    network,
    place,
  }: {
    id: string;
    token: string;
    account: AccountHolder | null;
    message: VisitorMessage;
    /** Their internet connection, if known. It isn't stored. */
    network: string | null;
    place: VisitorPlace;
  }): Promise<void> {
    const state = newConversation(id, token, account, place, now());
    const payload = await shopPayload();
    await createSummary(payload, state);

    this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS messages (
        position INTEGER PRIMARY KEY AUTOINCREMENT,
        id TEXT NOT NULL UNIQUE,
        author TEXT NOT NULL,
        name TEXT,
        text TEXT NOT NULL,
        at INTEGER NOT NULL,
        interrupted INTEGER NOT NULL DEFAULT 0,
        lookups TEXT NOT NULL DEFAULT '[]'
      )
    `);
    this.state = state;
    this.addVisitorMessage(message, place);
    await this.changed();

    if (await this.hasAssistant()) {
      // The visitor's chat connects while the answer is being written
      this.ctx.waitUntil(this.answer({ network }));
    } else {
      await this.waitForStaff();
    }
  }

  /** Opens a WebSocket at `/visitor` or `/staff`. */
  override fetch(request: Request): Response {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected a WebSocket", { status: 426 });
    }

    if (this.state === null) {
      return new Response("No such Conversation", { status: 404 });
    }

    const { pathname, searchParams } = new URL(request.url);
    const role = pathname === "/staff" ? "staff" : "visitor";

    // It may have gone to an Account since the visitor was admitted. Their browser tries again, which
    // checks who they are now.
    if (role === "visitor" && !this.isOwnedBy(searchParams.get("account"))) {
      return new Response("Not this visitor's Conversation", { status: 403 });
    }

    const { response, socket } = this.sockets.accept(role, {
      network: searchParams.get("network"),
      sessionId: searchParams.get("session"),
    });

    this.showMessages([socket]);
    this.showViews();

    return response;
  }

  override async webSocketMessage(
    socket: WebSocket,
    data: ArrayBuffer | string
  ): Promise<void> {
    // Closed from here, but the browser can go on sending until it hangs up
    if (!this.sockets.isOpen(socket)) {
      return;
    }

    const frame = this.ctx.getTags(socket).includes("visitor")
      ? readFrame(data)
      : null;

    if (frame === null) {
      this.sockets.end(socket, CLOSED.refused);
    } else if (this.state !== null) {
      await (frame.type === "message"
        ? this.receive(socket, frame)
        : this.act(frame));
    }
  }

  override webSocketClose(socket: WebSocket): void {
    this.sockets.hangUp(socket);

    if (this.state !== null) {
      // Staff see whether the visitor is still there
      this.showViews();
    }
  }

  override async alarm(): Promise<void> {
    const { state } = this;
    const time = now();

    if (state === null) {
      return;
    }

    if (deleteAt(state) <= time) {
      await this.expire();

      return;
    }

    if ((lateAt(state) ?? Infinity) <= time) {
      await this.remindStaff();
    }

    if ((state.emailAt ?? Infinity) <= time) {
      await this.emailReplies();
    }

    await this.changed();
  }

  /**
   * One Staff member takes the Conversation over from whoever they saw answering. If that has
   * changed since, somebody else was faster.
   */
  async takeOver(
    staff: StaffMember,
    seenStaffId: string | null
  ): Promise<string | null> {
    const { state } = this;

    if (state === null) {
      return DELETED;
    }

    if (state.staff?.id === staff.id) {
      return null;
    }

    if (state.staff !== null && state.staff.id !== seenStaffId) {
      return `${state.staff.name} has already taken over.`;
    }

    const awaited = state.status === "waiting" || this.isUnanswered();

    this.interrupt();
    this.add({ author: "notice", text: `${staff.name} joined` });
    await this.changed({
      ...NOT_WAITING,
      status: "staff",
      staff,
      waitingSince: awaited ? now() : null,
    });

    return null;
  }

  async say(staffId: string, message: VisitorMessage): Promise<string | null> {
    const { state } = this;

    if (state === null) {
      return DELETED;
    }

    if (state.staff?.id !== staffId) {
      return "Take over before you write.";
    }

    const isNew = this.add({
      ...message,
      author: "staff",
      name: state.staff.name,
    });

    if (isNew) {
      const time = now();
      await this.changed({
        ...NOT_WAITING,
        lastMessageAt: time,
        read: this.lastPosition(),
        emailAt: time + EMAIL_AFTER_MS,
      });
    }

    return null;
  }

  async handBack(staffId: string): Promise<string | null> {
    const { state } = this;

    if (state === null) {
      return DELETED;
    }

    if (state.staff?.id !== staffId) {
      return "You don't have this Conversation.";
    }

    const { name } = state.staff;
    const isOn = await this.hasAssistant();

    // Somebody else may have taken over meanwhile
    if (this.state?.staff?.id !== staffId) {
      return null;
    }

    this.add({
      author: "notice",
      text: isOn ? "The Assistant is back" : `${name} left`,
    });
    await this.changed({ ...NOT_WAITING, status: "assistant", staff: null });

    if (this.isAssistantsTurn()) {
      if (isOn) {
        this.ctx.waitUntil(this.answer());
      } else {
        await this.waitForStaff();
      }
    }

    return null;
  }

  async close(staffId: string): Promise<string | null> {
    const { state } = this;

    if (state === null) {
      return DELETED;
    }

    if (state.staff !== null && state.staff.id !== staffId) {
      return `${state.staff.name} has this Conversation.`;
    }

    if (state.status !== "closed") {
      this.interrupt();
      this.add({ author: "notice", text: "The Conversation was closed" });
      await this.changed({ ...NOT_WAITING, status: "closed", staff: null });
    }

    return null;
  }

  /** Deletes everything about the Conversation, here and in D1. */
  async erase(): Promise<void> {
    const { state } = this;

    if (state === null) {
      return;
    }

    this.answering?.stop.abort();
    this.answering = null;
    this.state = null;

    try {
      await deleteSummary(await shopPayload(), state.id);
    } catch (error) {
      this.state = state;

      throw error;
    }

    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
    this.sockets.close(CLOSED.gone, () => true);
    await theInbox().changed();
  }

  /**
   * Whether a visitor who holds its token may open the Conversation, with the Account they are signed
   * in to, if any. The first Account it is opened with owns it from then on. That is decided here,
   * without a pause between the check and the change, as the summary in D1 can be behind.
   */
  async admit(account: AccountHolder | null): Promise<boolean> {
    if (this.state?.account === null && account !== null) {
      this.update({ account });
      this.sockets.close(CHECK_AGAIN, (sessionId) => sessionId === null);
      await this.changed();

      // Signing in is as good as leaving an email address
      this.ctx.waitUntil(this.goOn());

      return true;
    }

    const owned = this.isOwnedBy(account?.id ?? null);

    // Later answers go to the Account's email address, which they may have changed
    if (
      owned &&
      account !== null &&
      (this.state?.account?.email !== account.email ||
        this.state.account.name !== account.name)
    ) {
      this.update({ account });
      await this.changed();
    }

    return owned;
  }

  /** Someone signed out, so every tab of that browser loses the Conversation. */
  closeSession(ended: string): void {
    this.sockets.close(CHECK_AGAIN, (sessionId) => sessionId === ended);
  }

  /** Whether it belongs to this Account, or to nobody if there is none. */
  private isOwnedBy(accountId: string | null): boolean {
    return (
      this.state !== null && (this.state.account?.id ?? null) === accountId
    );
  }

  private is(...statuses: ConversationStatus[]): boolean {
    return this.state !== null && statuses.includes(this.state.status);
  }

  private async receive(
    socket: WebSocket,
    { runId, message, place }: Extract<VisitorFrame, { type: "message" }>
  ): Promise<void> {
    // Sent again after a lost connection, it is there already
    const isNew = !this.has(message.id);

    if (isNew && this.isFlooded()) {
      this.sockets.send([socket], {
        type: EventType.RUN_ERROR,
        message: "That was a lot of messages. Wait a moment, then try again.",
        runId,
      } satisfies StreamChunk);
      this.showMessages([socket]);

      return;
    }

    if (isNew) {
      this.addVisitorMessage(message, place);
    }

    if (this.isAssistantsTurn()) {
      // The answer starts at once, so another message can't start a second one
      await Promise.all([this.answer({ runId }), this.changed()]);

      return;
    }

    // `useChat` waits for the end of an answer after each message, also when none comes
    if (this.answering?.runId !== runId) {
      const threadId = this.ctx.id.toString();
      this.sockets.send([socket], {
        type: EventType.RUN_STARTED,
        threadId,
        runId,
      } satisfies StreamChunk);
      this.sockets.send([socket], {
        type: EventType.RUN_FINISHED,
        threadId,
        runId,
      } satisfies StreamChunk);
    }

    if (isNew) {
      await this.tellStaff();
    }
  }

  /** Has Staff notice a new message that the Assistant won't answer. */
  private async tellStaff(): Promise<void> {
    const { state } = this;

    if (state?.status === "staff") {
      await this.changed({ waitingSince: state.waitingSince ?? now() });
      await this.alertInbox("message");
    } else if (state?.status === "waiting" || this.answering !== null) {
      await this.changed();
    } else {
      await this.waitForStaff();
    }
  }

  private async act(action: VisitorAction): Promise<void> {
    switch (action.type) {
      case "request-staff": {
        await this.waitForStaff();
        break;
      }

      case "cancel-request": {
        await this.cancelRequest();
        break;
      }

      case "email": {
        await this.changed({ email: normalizeEmail(action.email) });
        await this.goOn();
        break;
      }

      case "seen": {
        await this.markSeen(action.messageId);
        break;
      }

      default: {
        break;
      }
    }
  }

  /** Makes a Staff Request, unless there is one or a Staff member is here already. */
  private async waitForStaff(): Promise<void> {
    if (!this.is("assistant", "closed")) {
      return;
    }

    this.interrupt();
    this.update({
      ...NOT_WAITING,
      status: "waiting",
      waitingSince: now(),
    });

    const someoneThere = await isInboxStaffed();
    await this.changed({ someoneThere });

    // Unless somebody took over meanwhile
    if (this.is("waiting")) {
      await (someoneThere ? this.alertInbox("request") : this.emailStaff());
    }
  }

  private async cancelRequest(): Promise<void> {
    if (!this.is("waiting")) {
      return;
    }

    this.add({ author: "notice", text: "Request for a person cancelled" });
    await this.changed({ ...NOT_WAITING, status: "assistant" });

    await this.goOn();
  }

  private async markSeen(messageId: string): Promise<void> {
    const position =
      this.messages().find(({ id }) => id === messageId)?.position ?? 0;

    if (this.state !== null && position > this.state.seen) {
      this.update({ seen: position, emailAt: null });
      this.showViews();
      await this.schedule();
    }
  }

  private async remindStaff(): Promise<void> {
    this.update({ late: true });
    await this.alertInbox("late");

    // Also when somebody seemed to be there: an admin page left open looks the same
    if (this.is("waiting") || !(await isInboxStaffed())) {
      await this.emailStaff();
    }
  }

  private async alertInbox(
    reason: "request" | "message" | "late"
  ): Promise<void> {
    const { state } = this;

    if (state !== null) {
      await attempt("alert the inbox", async () => {
        await theInbox().alert({
          reason,
          conversationId: state.id,
          staffId: state.staff?.id ?? null,
        });
      });
    }
  }

  /** Emails Staff that a visitor waits, once for each wait. */
  private async emailStaff(): Promise<void> {
    const { state } = this;

    if (state === null || state.alerted) {
      return;
    }

    this.update({ alerted: true });

    const worked = await attempt("email Staff about a visitor", async () => {
      const { alertEmail } = await readChatSettings(await shopPayload());

      if (alertEmail !== null) {
        const url = new URL(
          `/admin/collections/conversations/${state.id}`,
          this.env.BETTER_AUTH_URL
        );

        await supportDeps().notifications.send({
          kind: "staff-request",
          to: alertEmail,
          url: url.href,
        });
      }
    });

    if (!worked) {
      this.update({ alerted: false });
    }
  }

  /** Emails what Staff wrote and the visitor hasn't seen. */
  private async emailReplies(): Promise<void> {
    const { state } = this;

    if (state === null) {
      return;
    }

    const to = replyAddress(state);
    const since = Math.max(state.seen, state.emailed);

    const replies = this.messages().filter(
      ({ author, position }) => author === "staff" && position > since
    );

    const last = replies.at(-1);

    this.update({ emailAt: null });

    if (to === null || last === undefined) {
      return;
    }

    this.update({ emailed: last.position });

    const worked = await attempt("email a reply", async () => {
      await supportDeps().notifications.send({
        kind: "staff-reply",
        to,
        staffName: last.name ?? "Staff",
        messages: replies.map(({ id, text }) => ({ id, text })),
        url: new URL(`/chat/${state.token}`, this.env.SHOP_URL).href,
        needsAccount: state.account !== null,
      });
    });

    if (!worked) {
      this.update({
        emailAt: now() + RETRY_MS,
        emailed: state.emailed,
      });
    }
  }

  private async expire(): Promise<void> {
    const worked = await attempt("delete an old Conversation", async () => {
      await this.erase();
    });

    if (!worked) {
      await this.ctx.storage.setAlarm(Date.now() + DAY_MS);
    }
  }

  private isAssistantsTurn(): boolean {
    return (
      this.is("assistant", "closed") &&
      this.answering === null &&
      this.isUnanswered()
    );
  }

  /** Someone who isn't signed in only gets the first answer without leaving an email address. */
  private needsEmail(): boolean {
    return (
      this.state !== null &&
      replyAddress(this.state) === null &&
      this.count("author = 'assistant'") > 0
    );
  }

  private async hasAssistant(): Promise<boolean> {
    const isOn = await isAssistantOn(await shopPayload());
    this.update({ hasAssistant: isOn });

    return isOn;
  }

  /** Answers what the Assistant couldn't before, unless it is switched off. */
  private async goOn(): Promise<void> {
    if ((await this.hasAssistant()) && this.isAssistantsTurn()) {
      await this.answer();
    }
  }

  /** Has the Assistant answer, or do what comes instead when it can't. */
  private async answer({
    network = this.sockets.network("visitor"),
    runId = crypto.randomUUID(),
  }: { network?: string | null; runId?: string } = {}): Promise<void> {
    const answer: Answer = {
      runId,
      messageId: crypto.randomUUID(),
      text: "",
      readTo: 0,
      lookups: [],
      stop: new AbortController(),
    };

    this.answering = answer;
    this.showViews();
    this.broadcast({
      type: EventType.RUN_STARTED,
      threadId: this.ctx.id.toString(),
      runId,
    });

    const outcome = await this.write(answer, network);

    if (outcome === "failed" && answer.text !== "") {
      // Half an answer is still worth keeping
      this.endAnswer(answer, true);
    } else if (outcome === "failed") {
      this.answering = null;
      this.broadcast({
        type: EventType.RUN_ERROR,
        message:
          "The Assistant could not answer. Try again, or ask for a person.",
        runId,
      });
    } else if (outcome !== "interrupted") {
      this.endAnswer(answer);
    }

    await (outcome === "off" ? this.waitForStaff() : this.changed());

    // Written while the answer was
    if (outcome === "answered" && this.isAssistantsTurn()) {
      await this.answer({ network });
    }
  }

  private async write(
    answer: Answer,
    network: string | null
  ): Promise<Outcome> {
    const { signal } = answer.stop;

    try {
      const assistant = await getAssistant(await shopPayload());

      if (signal.aborted) {
        return "interrupted";
      }

      this.update({ hasAssistant: assistant !== null });

      if (assistant === null) {
        return "off";
      }

      this.update({ status: "assistant" });

      if (this.needsEmail()) {
        return "held";
      }

      return await this.writeWithin(answer, assistant, network);
    } catch (error) {
      if (signal.aborted) {
        return "interrupted";
      }

      console.error(
        "The Assistant could not answer",
        error instanceof Error ? error.name : "unknown"
      );

      return "failed";
    }
  }

  /** Writes the answer if there is enough of today's budget left for it. */
  private async writeWithin(
    answer: Answer,
    assistant: Assistant,
    network: string | null
  ): Promise<Outcome> {
    const { signal } = answer.stop;
    const { state } = this;

    if (state === null) {
      return "interrupted";
    }

    const budget = theBudget();
    const day = dayOf(supportDeps().clock.now());

    const reservation = await budget.reserve({
      visitor: state.account?.id ?? state.id,
      network,
    });

    if ("refused" in reservation) {
      this.update({
        allowance: {
          day,
          left: state.allowance?.day === day ? state.allowance.left : 0,
          limit: reservation.refused,
        },
      });

      return signal.aborted ? "interrupted" : "held";
    }

    const { id, left } = reservation;
    let spent: Spent = { neurons: 0, searches: 0 };

    try {
      if (!signal.aborted) {
        await this.stream(answer, assistant, state, (soFar) => {
          spent = soFar;
        });
      }
    } finally {
      await budget.settle(id, spent, answer.text !== "");
    }

    if (answer.text !== "") {
      this.update({
        allowance: { day, left, limit: left === 0 ? "visitor" : null },
      });
    }

    if (signal.aborted) {
      return "interrupted";
    }

    return answer.text === "" ? "failed" : "answered";
  }

  /** Passes the Assistant's words on as it writes them, until it is done or cut short. */
  private async stream(
    answer: Answer,
    assistant: Assistant,
    { account, id, place }: ConversationState,
    onSpent: (spent: Spent) => void
  ): Promise<void> {
    const { messageId, stop } = answer;
    const messages = this.messages();
    const read = this.read();

    const isNew = ({ author, position }: StoredMessage) =>
      author === "visitor" && position > read;

    answer.readTo = this.lastPosition();

    const deltas = assistant.answer({
      conversationId: id,
      // What was written during the last answer comes before it, but wasn't answered
      turns: [
        ...messages.filter((message) => !isNew(message)),
        ...messages.filter(isNew),
      ].flatMap(({ author, text }) =>
        author === "notice" ? [] : [{ author, text }]
      ),
      accountId: account?.id ?? null,
      place,
      signal: stop.signal,
      onSpent,
      onLookup: (lookup) => {
        answer.lookups.push(lookup);
      },
    });

    for await (const delta of deltas) {
      if (stop.signal.aborted) {
        return;
      }

      if (delta !== "") {
        if (answer.text === "") {
          this.broadcast({
            type: EventType.TEXT_MESSAGE_START,
            messageId,
            role: "assistant",
          });
        }

        answer.text += delta;
        this.broadcast({
          type: EventType.TEXT_MESSAGE_CONTENT,
          messageId,
          delta,
        });
      }
    }
  }

  /** Cuts the Assistant short, keeping what it said so far. */
  private interrupt(): void {
    if (this.answering !== null) {
      const answer = this.answering;
      answer.stop.abort();
      this.endAnswer(answer, true);
    }
  }

  private endAnswer(
    { lookups, messageId, readTo, runId, text }: Answer,
    interrupted = false
  ): void {
    this.answering = null;

    if (text !== "") {
      this.broadcast({ type: EventType.TEXT_MESSAGE_END, messageId });
      this.update({ lastMessageAt: now(), read: readTo });
      this.add({
        id: messageId,
        author: "assistant",
        text,
        interrupted,
        lookups,
      });
    }

    this.showViews();
    this.broadcast({
      type: EventType.RUN_FINISHED,
      threadId: this.ctx.id.toString(),
      runId,
    });
  }

  private addVisitorMessage(
    message: VisitorMessage,
    place: VisitorPlace
  ): void {
    this.add({ ...message, author: "visitor" });
    this.update({ place, lastMessageAt: now() });
  }

  /** Stores a message and shows it to everyone, unless it is already there. */
  private add({
    id = crypto.randomUUID(),
    author,
    name = null,
    text,
    interrupted = false,
    lookups = [],
  }: Partial<StoredMessage> & Pick<StoredMessage, "author" | "text">): boolean {
    const { rowsWritten } = this.ctx.storage.sql.exec(
      "INSERT INTO messages (id, author, name, text, at, interrupted, lookups) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING",
      id,
      author,
      name,
      text,
      now(),
      interrupted ? 1 : 0,
      JSON.stringify(lookups)
    );

    const isNew = rowsWritten > 0;

    if (isNew) {
      this.showMessages(this.sockets.open());
    }

    return isNew;
  }

  private messages(): StoredMessage[] {
    return this.ctx.storage.sql
      .exec("SELECT * FROM messages ORDER BY position")
      .toArray()
      .map((row) => storedMessage.parse(row));
  }

  private has(messageId: string): boolean {
    return this.count("id = ?", messageId) > 0;
  }

  private count(where: string, ...values: (string | number)[]): number {
    return count.parse(
      this.ctx.storage.sql
        .exec(
          `SELECT count(*) AS count FROM messages WHERE ${where}`,
          ...values
        )
        .one()
    ).count;
  }

  private isFlooded(): boolean {
    const time = now();

    const since = (at: number) =>
      this.count("author = 'visitor' AND at > ?", at);

    return (
      since(time - MINUTE_MS) >= MAX_PER_MINUTE ||
      since(time - DAY_MS) >= MAX_PER_DAY
    );
  }

  private isUnanswered(): boolean {
    return this.count("author = 'visitor' AND position > ?", this.read()) > 0;
  }

  private read(): number {
    return this.state?.read ?? 0;
  }

  private lastPosition(): number {
    return this.messages().at(-1)?.position ?? 0;
  }

  private update(patch: Partial<ConversationState>): void {
    if (this.state !== null) {
      this.state = { ...this.state, ...patch };
      this.ctx.storage.kv.put(STATE, this.state);
    }
  }

  /** Changes the Conversation and tells everyone who shows it. */
  private async changed(patch: Partial<ConversationState> = {}): Promise<void> {
    if (this.state === null) {
      return;
    }

    this.update(patch);
    this.showViews();
    await this.save();
    await this.schedule();
  }

  private async schedule(): Promise<void> {
    if (this.state !== null) {
      await this.ctx.storage.setAlarm(nextAlarm(this.state));
    }
  }

  private async writeSummary(): Promise<void> {
    const { state } = this;

    if (state === null) {
      return;
    }

    const worked = await attempt("save a Conversation's summary", async () => {
      await saveSummary(await shopPayload(), state);
      await theInbox().changed();
    });

    this.update({ saveAt: worked ? null : now() + RETRY_MS });
  }

  private showMessages(sockets: WebSocket[]): void {
    if (sockets.length === 0) {
      return;
    }

    const messages = this.messages();

    for (const isForStaff of [true, false]) {
      // It replaces what a browser shows, so it can be sent at any time
      this.sockets.send(
        sockets.filter(
          (socket) => this.ctx.getTags(socket).includes("staff") === isForStaff
        ),
        {
          type: EventType.MESSAGES_SNAPSHOT,
          messages: messages.map((message) => chatMessage(message, isForStaff)),
        } satisfies StreamChunk
      );
    }

    if (this.answering !== null) {
      const { messageId, runId, text } = this.answering;

      this.sockets.send(sockets, {
        type: EventType.RUN_STARTED,
        threadId: this.ctx.id.toString(),
        runId,
      } satisfies StreamChunk);

      if (text !== "") {
        this.sockets.send(sockets, {
          type: EventType.TEXT_MESSAGE_START,
          messageId,
          role: "assistant",
        } satisfies StreamChunk);
        this.sockets.send(sockets, {
          type: EventType.TEXT_MESSAGE_CONTENT,
          messageId,
          delta: text,
        } satisfies StreamChunk);
      }
    }
  }

  private showViews(): void {
    const { state } = this;

    if (state === null) {
      return;
    }

    const visitors = this.sockets.open("visitor");
    const { account, email, late, place, someoneThere, staff, status } = state;

    const allowance =
      state.allowance?.day === dayOf(supportDeps().clock.now())
        ? state.allowance
        : null;

    this.sockets.send(visitors, {
      type: "view",
      view: {
        status,
        staffName: staff?.name ?? null,
        someoneThere,
        late,
        email: replyAddress(state),
        signedIn: account !== null,
        hasAssistant: state.hasAssistant,
        isAnswering: this.answering !== null,
        asksForEmail:
          state.hasAssistant &&
          this.is("assistant", "closed") &&
          this.answering === null &&
          this.needsEmail(),
        answersLeft: allowance?.left ?? null,
        limit: allowance?.limit ?? null,
        unseen: this.count(
          "author IN ('assistant', 'staff') AND position > ?",
          state.seen
        ),
      } satisfies VisitorView,
    });
    this.sockets.send(this.sockets.open("staff"), {
      type: "view",
      view: {
        status,
        staff,
        waitingSince: state.waitingSince,
        late,
        visitor: {
          account,
          email,
          page: place.page,
          here: visitors.length > 0,
        },
      } satisfies StaffView,
    });
  }

  private broadcast(chunk: StreamChunk): void {
    this.sockets.send(this.sockets.open(), chunk);
  }
}
