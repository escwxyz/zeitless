import { evictDurableObject } from "cloudflare:test";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

import type { Assistant } from "@/modules/support/assistant/assistant.port";
import { overrideAssistant } from "@/modules/support/assistant/runtime.server";
import { overrideSupportDeps } from "@/modules/support/runtime.server";
import { asSupport } from "@/modules/support/support.access";
import {
  ALERTS_TO,
  answering,
  begin,
  hireStaff,
  openAccount,
  openInbox,
  openSupport,
  pass,
  visit,
  watch,
} from "@/test/support";
import type { Support } from "@/test/support";

import { conversationOf } from "./conversation.server";

let support: Support;

const reply = (text: string) => ({ id: crypto.randomUUID(), text });

/** An Assistant that says "Let me " and then waits until it is told to go on. */
function pausing() {
  const pause = new AbortController();

  const assistant: Assistant = {
    async *answer() {
      yield { type: "text", delta: "Let me " };
      await vi.waitUntil(() => pause.signal.aborted, { timeout: 4000 });
      yield { type: "text", delta: "check." };
    },
  };

  return {
    assistant,
    goOn: () => {
      pause.abort();
    },
  };
}

describe("Conversation", () => {
  beforeEach(async () => {
    support = await openSupport();
  });

  afterEach(() => {
    overrideAssistant(null);
    overrideSupportDeps({});
  });

  describe("A Conversation with the Assistant", () => {
    it("streams an answer to the visitor's chat", async () => {
      overrideAssistant(answering("It is ", "58 cm wide."));
      const { id } = await begin("Hello");
      const { client, shown } = await visit(id);

      await client.sendMessage("How wide is it?");

      expect(shown().slice(-2)).toStrictEqual([
        { role: "user", text: "How wide is it?" },
        { role: "assistant", text: "It is 58 cm wide." },
      ]);
    });

    it("answers after it has slept, knowing what was said before", async () => {
      const answer = vi.fn<Assistant["answer"]>(answering("Yes.").answer);
      overrideAssistant({ answer });
      const { conversation, id } = await begin("Is it wool?");
      const { client, shown } = await visit(id);
      await vi.waitFor(() => {
        expect(shown()).toHaveLength(2);
      });

      await evictDurableObject(conversation);
      await client.sendMessage("Really?");

      expect(answer.mock.calls.at(-1)?.[0].turns).toStrictEqual([
        { author: "visitor", text: "Is it wool?" },
        { author: "assistant", text: "Yes." },
        { author: "visitor", text: "Really?" },
      ]);
    });

    it("tells the visitor when an answer fails, and keeps their message", async () => {
      overrideAssistant(answering("Hi."));
      const { id } = await begin("Hello");
      const { client, shown } = await visit(id);
      const logged = vi.spyOn(console, "error").mockReturnValue();
      overrideAssistant({
        answer() {
          throw new Error("Out of order");
        },
      });

      await client.sendMessage("Is it wool?");

      expect(client.getError()?.message).toBe(
        "The Assistant could not answer."
      );
      expect(shown()).toContainEqual({ role: "user", text: "Is it wool?" });
      expect(logged).toHaveBeenCalledWith(expect.any(String), "Error");

      logged.mockRestore();
    });

    it("stops in the middle of an answer when Staff take over, and stays silent", async () => {
      const { assistant, goOn } = pausing();
      overrideAssistant(assistant);
      const staff = await hireStaff(support, "Jie");
      const { conversation, id } = await begin("Is it wool?");
      const { client, shown, view } = await visit(id);
      await vi.waitFor(() => {
        expect(shown().at(-1)?.text).toBe("Let me ");
      });

      await expect(conversation.takeOver(staff, null)).resolves.toBeNull();

      goOn();
      await client.sendMessage("Hello?");

      expect(shown().map(({ text }) => text)).toStrictEqual([
        "Is it wool?",
        "Let me ",
        "Jie joined",
        "Hello?",
      ]);
      expect(client.getMessages()[1]?.metadata).toMatchObject({
        author: "assistant",
        interrupted: true,
      });
      expect(view()).toMatchObject({ status: "staff", staffName: "Jie" });
    });

    it("goes on by itself after a hand-back only if the visitor awaits an answer", async () => {
      overrideAssistant(answering("It is."));
      const staff = await hireStaff(support, "Jie");
      const { conversation, id } = await begin("Is it wool?");
      const { client, shown } = await visit(id);

      await conversation.takeOver(staff, null);
      await conversation.say(staff.id, reply("Yes."));
      await conversation.handBack(staff.id);
      await vi.waitFor(() => {
        expect(shown().at(-1)?.text).toBe("The Assistant is back");
      });

      await conversation.takeOver(staff, null);
      await client.sendMessage("Pure wool?");
      await conversation.handBack(staff.id);

      await vi.waitFor(() => {
        expect(shown().at(-1)?.text).toBe("It is.");
      });
    });

    it("lets the visitor ask for a person, who the Assistant then leaves it to", async () => {
      const answer = vi.fn<Assistant["answer"]>(answering("Yes.").answer);
      overrideAssistant({ answer });
      const { id } = await begin("Is it wool?");
      const { act, client, shown, view } = await visit(id);
      await vi.waitFor(() => {
        expect(shown()).toHaveLength(2);
      });

      act({ type: "request-staff" });
      await vi.waitFor(() => {
        expect(view()?.status).toBe("waiting");
      });
      await client.sendMessage("Are you there?");

      expect(answer).toHaveBeenCalledOnce();

      act({ type: "cancel-request" });
      await vi.waitFor(() => {
        expect(shown().at(-1)?.text).toBe("Yes.");
      });

      expect(answer).toHaveBeenCalledTimes(2);
    });
  });

  describe("A Staff Request", () => {
    it("emails Staff once when nobody has the inbox open", async () => {
      const { id } = await begin("Hello");
      const { client, view } = await visit(id);

      await client.sendMessage("Hello?");

      expect(view()).toMatchObject({ status: "waiting", someoneThere: false });

      await pass(support, id, 6);

      expect(support.emails).toStrictEqual([
        {
          kind: "staff-request",
          to: ALERTS_TO,
          url: expect.stringContaining(`/admin/inbox?conversation=${id}`),
        },
      ]);
    });

    it("alerts the inbox instead when somebody has it open", async () => {
      const inbox = await openInbox();
      const { id } = await begin("Hello");
      const { view } = await visit(id);

      await vi.waitFor(() => {
        expect(view()).toMatchObject({ status: "waiting", someoneThere: true });
        expect(inbox.alerts()).toContainEqual({
          reason: "request",
          conversationId: id,
          staffId: null,
        });
      });

      expect(support.emails).toStrictEqual([]);

      inbox.close();
    });

    it("can be cancelled until Staff take over", async () => {
      const staff = await hireStaff(support, "Jie");
      const { conversation, id } = await begin("Hello");
      const { act, client, view } = await visit(id);

      act({ type: "cancel-request" });
      await vi.waitFor(() => {
        expect(view()?.status).toBe("assistant");
      });

      await client.sendMessage("I do need someone");
      await vi.waitFor(() => {
        expect(view()?.status).toBe("waiting");
      });

      await conversation.takeOver(staff, null);
      act({ type: "cancel-request" });
      await client.sendMessage("Hi");

      expect(view()?.status).toBe("staff");
    });

    it("reminds Staff after five minutes and tells the visitor", async () => {
      const inbox = await openInbox();
      const staff = await hireStaff(support, "Jie");
      const { conversation, id } = await begin("Hello");
      const { client, view } = await visit(id);
      await conversation.takeOver(staff, null);
      await conversation.say(staff.id, reply("Hi!"));

      await pass(support, id, 6);

      expect(view()?.late).toBeFalsy();

      await client.sendMessage("Is it wool?");
      await pass(support, id, 6);

      await vi.waitFor(() => {
        expect(view()?.late).toBeTruthy();
        expect(inbox.alerts()).toContainEqual({
          reason: "late",
          conversationId: id,
          staffId: staff.id,
        });
      });

      await conversation.say(staff.id, reply("It is."));

      await vi.waitFor(() => {
        expect(view()?.late).toBeFalsy();
      });

      inbox.close();
    });
  });

  describe("Staff in a Conversation", () => {
    it("are one at a time, also when two take over at once", async () => {
      const [anna, ben] = await Promise.all([
        hireStaff(support, "Anna"),
        hireStaff(support, "Ben"),
      ]);

      const { conversation, id } = await begin("Hello");

      const outcomes = await Promise.all([
        conversation.takeOver(anna, null),
        conversation.takeOver(ben, null),
      ]);

      expect(outcomes).toStrictEqual([null, "Anna has already taken over."]);
      await expect(conversation.say(ben.id, reply("Hi"))).resolves.toBe(
        "Take over before you write."
      );

      // Ben sees that Anna has it now, and takes over from her
      await expect(conversation.takeOver(ben, anna.id)).resolves.toBeNull();
      await expect(conversation.say(anna.id, reply("Hi"))).resolves.toBe(
        "Take over before you write."
      );
      await expect(conversation.say(ben.id, reply("Hi"))).resolves.toBeNull();

      const { shown } = await visit(id);
      await vi.waitFor(() => {
        expect(shown().at(-1)).toStrictEqual({
          role: "assistant",
          name: "Ben",
          text: "Hi",
        });
      });
    });

    it("see who they talk to", async () => {
      const account = await openAccount(support);
      const { id } = await begin("Hello", account);
      const { view } = await watch(id);

      const { client } = await visit(id);
      await client.sendMessage("Where is it?");

      await vi.waitFor(() => {
        expect(view()).toMatchObject({
          status: "waiting",
          visitor: { account, here: true },
        });
      });
    });

    it("leave a visitor without an answer waiting when there is no Assistant", async () => {
      const staff = await hireStaff(support, "Jie");
      const { conversation, id } = await begin("Hello");
      const { shown, view } = await visit(id);

      await conversation.takeOver(staff, null);
      await conversation.handBack(staff.id);

      await vi.waitFor(() => {
        expect(view()?.status).toBe("waiting");
        expect(shown().at(-1)?.text).toBe("Jie left");
      });
    });

    it("close a Conversation, which opens again when the visitor writes", async () => {
      const staff = await hireStaff(support, "Jie");
      const { conversation, id } = await begin("Hello");
      const { client, view } = await visit(id);

      await expect(conversation.close(staff.id)).resolves.toBeNull();

      await vi.waitFor(() => {
        expect(view()?.status).toBe("closed");
      });

      await client.sendMessage("One more thing");
      await vi.waitFor(() => {
        expect(view()?.status).toBe("waiting");
      });
    });

    it("find it in the inbox, whoever has waited longest first", async () => {
      const staff = await hireStaff(support, "Jie");
      const first = await begin("First");
      support.clock.advance(1000);
      const second = await begin("Second");
      const taken = await begin("Taken");
      await taken.conversation.takeOver(staff, null);

      const inbox = await openInbox();
      const ours = new Set([first.id, second.id, taken.id]);

      await vi.waitFor(() => {
        expect(
          inbox
            .entries()
            .filter(({ id }) => ours.has(id))
            .map(({ id, staff: by }) => [id, by?.name])
        ).toStrictEqual([
          [first.id, undefined],
          [second.id, undefined],
          [taken.id, "Jie"],
        ]);
      });

      inbox.close();
    });
  });

  describe("Replies to a visitor who left", () => {
    it("are emailed together, with a link back", async () => {
      const staff = await hireStaff(support, "Jie");
      const { conversation, id, token } = await begin("Hello");
      const { act, view } = await visit(id);
      act({ type: "email", email: "Sam@Example.com" });
      await vi.waitFor(() => {
        expect(view()?.email).toBe("sam@example.com");
      });
      await conversation.takeOver(staff, null);
      support.emails.length = 0;

      await conversation.say(staff.id, reply("Hi!"));
      await conversation.say(staff.id, reply("It is wool."));
      await pass(support, id, 3);
      await pass(support, id, 3);

      expect(support.emails).toStrictEqual([
        {
          kind: "staff-reply",
          to: "sam@example.com",
          staffName: "Jie",
          messages: [
            { id: expect.any(String), text: "Hi!" },
            { id: expect.any(String), text: "It is wool." },
          ],
          url: expect.stringContaining(`/chat/${token}`),
          needsAccount: false,
        },
      ]);
    });

    it("aren't emailed once they were seen", async () => {
      const staff = await hireStaff(support, "Jie");
      const account = await openAccount(support);
      const { conversation, id } = await begin("Hello", account);
      const { act, client, view } = await visit(id);
      await conversation.takeOver(staff, null);
      await conversation.say(staff.id, reply("Hi!"));
      await vi.waitFor(() => {
        expect(view()?.unseen).toBe(1);
      });
      support.emails.length = 0;

      act({ type: "seen", messageId: client.getMessages().at(-1)?.id ?? "" });
      await vi.waitFor(() => {
        expect(view()?.unseen).toBe(0);
      });
      await pass(support, id, 3);

      expect(support.emails).toStrictEqual([]);
    });
  });

  describe("A lost connection", () => {
    it("doesn't lose or repeat a message sent meanwhile", async () => {
      const staff = await hireStaff(support, "Jie");
      const { conversation, id } = await begin("Hello");
      const { client, drop, lineUp, shown } = await visit(id);
      await conversation.takeOver(staff, null);
      await lineUp();
      drop();

      await client.sendMessage("Are you there?");

      await vi.waitFor(() => {
        expect(shown().map(({ text }) => text)).toStrictEqual([
          "Hello",
          "Jie joined",
          "Are you there?",
        ]);
      });
    });

    it("goes on with an answer from where it is", async () => {
      const { id } = await begin("Hello");
      const { assistant, goOn } = pausing();
      overrideAssistant(assistant);
      const { act, drop, lineUp, shown, view } = await visit(id);
      act({ type: "cancel-request" });
      await vi.waitFor(() => {
        expect(view()?.status).toBe("assistant");
        expect(shown().at(-1)?.text).toBe("Let me ");
      });
      await lineUp();
      drop();
      await scheduler.wait(1200);
      goOn();

      await vi.waitFor(() => {
        expect(shown().at(-1)?.text).toBe("Let me check.");
      });

      expect(
        shown().filter(({ text }) => text.startsWith("Let me"))
      ).toHaveLength(1);
    });
  });

  describe("The end of a Conversation", () => {
    it("comes 90 days after its last message", async () => {
      const { id } = await begin("Hello");
      const { isGone } = await visit(id);

      const summary = async () =>
        await support.payload.count({
          collection: "conversations",
          where: { id: { equals: id } },
          ...asSupport,
        });

      await pass(support, id, 89 * 24 * 60);

      await expect(summary()).resolves.toMatchObject({ totalDocs: 1 });

      await pass(support, id, 2 * 24 * 60);

      await expect(summary()).resolves.toMatchObject({ totalDocs: 0 });

      await vi.waitFor(() => {
        expect(isGone()).toBeTruthy();
      });

      await expect(visit(id)).rejects.toThrow("404");
    });
  });

  describe("A visitor's WebSocket", () => {
    it("is refused more messages than anyone types", async () => {
      const { id } = await begin("0");
      const { client, shown } = await visit(id);

      const texts = Array.from({ length: 10 }, (_, index) => `${index + 1}`);
      await Promise.all(
        texts.map(async (text) => {
          await client.sendMessage(text);
        })
      );

      await vi.waitFor(() => {
        expect(client.getError()?.message).toContain("Wait a moment");
        expect(shown().at(-1)?.text).toBe("9");
      });
    });

    it("is closed when it sends anything else", async () => {
      const { id } = await begin("Hello");

      const { webSocket } = await conversationOf(id).fetch(
        "https://shop.test/visitor",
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
});
