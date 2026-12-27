import { env, withEnv } from "cloudflare:workers";
import { getPayload } from "payload";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

import type { EmailMessage } from "@/modules/system/notifications/email-message";
import config from "@/payload.config";

import { resendContacts } from "./contacts.resend";
import { d1Subscribers } from "./subscribers.d1";
import { createSubscribers } from "./subscribers.server";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const email = "jo@example.com";

function openNews() {
  let now = Date.parse("2027-03-01T10:00:00.000Z");
  const emails: EmailMessage[] = [];
  const listed: string[] = [];
  const down = { queue: false, resend: false };

  const news = createSubscribers({
    storage: d1Subscribers(env.DATABASE),
    clock: { now: () => new Date(now) },
    siteUrl: "http://localhost:3000",
    notifications: {
      send: async (message) => {
        await Promise.resolve();

        if (down.queue) {
          throw new Error("Queue is down");
        }

        emails.push(message);
      },
    },
    contacts: {
      subscribe: async (address) => {
        await Promise.resolve();

        if (down.resend) {
          throw new Error("Resend is down");
        }

        listed.push(address);
      },
      remove: async () => {
        await Promise.resolve();
      },
    },
  });

  return {
    ...news,
    emails,
    listed,
    down,
    pass: (ms: number) => {
      now += ms;
    },
    /** The token in the last confirmation email. */
    lastToken: () => {
      const last = emails.at(-1);

      return last?.kind === "news-confirmation"
        ? (last.url.split("/").at(-1) ?? "")
        : "";
    },
  };
}

const rows = async () => {
  const { results } = await env.DATABASE.prepare(
    "SELECT email, confirmed_at, token_hash FROM subscribers"
  ).all<{ email: string; confirmed_at: string | null; token_hash: string }>();

  return results;
};

/** Answers Resend's API with these statuses in turn, and records what was asked. */
function fakeResend(...statuses: number[]) {
  const asked: string[] = [];

  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const request = new Request(input, init);
    const { pathname } = new URL(request.url);
    asked.push(`${request.method} ${pathname} ${await request.text()}`.trim());

    return new Response("{}", { status: statuses.shift() ?? 500 });
  });

  return asked;
}

describe("Subscribers", () => {
  beforeEach(async () => {
    await env.DATABASE.prepare("DELETE FROM subscribers").run();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("only join Resend's list once they confirm by email", async () => {
    const news = openNews();
    await news.requestNews(" Jo@Example.com ");
    await news.runScheduledWork();

    expect(news.emails).toStrictEqual([
      {
        kind: "news-confirmation",
        to: email,
        url: expect.stringMatching(
          /^http:\/\/localhost:3000\/news\/confirm\/[\w-]{43}$/u
        ),
      },
    ]);
    expect(news.listed).toStrictEqual([]);

    await expect(news.confirmNews(news.lastToken())).resolves.toBeTruthy();

    await news.runScheduledWork();
    await news.runScheduledWork();

    expect(news.listed).toStrictEqual([email]);
  });

  it("aren't confirmed by an unknown link, and the link itself isn't stored", async () => {
    const news = openNews();
    await news.requestNews(email);

    await expect(news.confirmNews("guess")).resolves.toBeFalsy();
    await expect(rows()).resolves.toStrictEqual([
      { email, confirmed_at: null, token_hash: expect.any(String) },
    ]);

    const [row] = await rows();

    expect(row?.token_hash).not.toBe(news.lastToken());
  });

  it("get one confirmation email however often the form is sent", async () => {
    const news = openNews();
    await Promise.all([news.requestNews(email), news.requestNews(email)]);

    expect(news.emails).toHaveLength(1);

    news.pass(5 * MINUTE);
    await news.requestNews(email);

    expect(news.emails).toHaveLength(2);
  });

  it("can sign up again right away when the email couldn't be queued", async () => {
    const news = openNews();
    news.down.queue = true;

    await expect(news.requestNews(email)).rejects.toThrow("Queue is down");

    news.down.queue = false;
    await news.requestNews(email);

    expect(news.emails).toHaveLength(1);
  });

  it("are forgotten when they don't confirm in time", async () => {
    const news = openNews();
    await news.requestNews(email);
    news.pass(7 * DAY);

    await expect(news.confirmNews(news.lastToken())).resolves.toBeFalsy();

    await news.runScheduledWork();

    await expect(rows()).resolves.toStrictEqual([]);
  });

  it("rejoin the list by confirming again, after unsubscribing in Resend", async () => {
    const news = openNews();
    await news.requestNews(email);
    await news.confirmNews(news.lastToken());
    await news.runScheduledWork();
    news.pass(30 * DAY);
    await news.requestNews(email);
    await news.runScheduledWork();

    expect(news.listed).toHaveLength(1);

    await news.confirmNews(news.lastToken());
    await news.runScheduledWork();

    expect(news.listed).toHaveLength(2);
  });

  it("are synced later when Resend is down", async () => {
    vi.spyOn(console, "error").mockReturnValue();
    const news = openNews();
    await news.requestNews(email);
    await news.confirmNews(news.lastToken());
    news.down.resend = true;
    await news.runScheduledWork();
    news.down.resend = false;
    await news.runScheduledWork();

    expect(news.listed).toStrictEqual([]);

    news.pass(10 * MINUTE);
    await news.runScheduledWork();

    expect(news.listed).toStrictEqual([email]);
  });

  it("leave Resend too when Staff delete them", async () => {
    const asked = fakeResend(200);
    const news = openNews();
    await news.requestNews(email);
    const payload = await getPayload({ config });
    const resend = { RESEND_API_KEY: "re_test", RESEND_SEGMENT_ID: "seg" };

    await withEnv(
      { ...env, ...resend },
      async () =>
        await payload.delete({
          collection: "subscribers",
          where: { email: { equals: email } },
          overrideAccess: true,
        })
    );

    expect(asked).toStrictEqual(["DELETE /contacts/jo%40example.com"]);
    await expect(rows()).resolves.toStrictEqual([]);
  });
});

describe(resendContacts, () => {
  const contacts = resendContacts("re_test", "seg", ["news", "drops"]);
  const path = "/contacts/jo%40example.com";

  const topics =
    '[{"id":"news","subscription":"opt_in"},{"id":"drops","subscription":"opt_in"}]';

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("creates a contact Resend doesn't know, in the segment", async () => {
    const asked = fakeResend(404, 200);
    await contacts.subscribe(email);

    expect(asked).toStrictEqual([
      `PATCH ${path} {"unsubscribed":false}`,
      `POST /contacts {"email":"${email}","unsubscribed":false,"segments":[{"id":"seg"}],"topics":${topics}}`,
    ]);
  });

  it("takes back every opt-out of one it does", async () => {
    const asked = fakeResend(200, 200, 409);
    await contacts.subscribe(email);

    expect(asked).toStrictEqual([
      `PATCH ${path} {"unsubscribed":false}`,
      `PATCH ${path}/topics ${topics}`,
      `POST ${path}/segments/seg`,
    ]);
  });

  it("fails when Resend does, without repeating the address", async () => {
    fakeResend(403);

    await expect(contacts.subscribe(email)).rejects.toThrow(
      /^Resend answered PATCH with 403$/u
    );
  });

  it("removes a contact, even one that is already gone", async () => {
    const asked = fakeResend(404);
    await contacts.remove(email);

    expect(asked).toStrictEqual([`DELETE ${path}`]);
  });
});
