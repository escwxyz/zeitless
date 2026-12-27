import { env } from "cloudflare:workers";
import { handleEndpoints } from "payload";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

import config from "@/payload.config";
import { openShop, seedDrop, seedPiece } from "@/test/shop";
import type { Shop } from "@/test/shop";

import type { Broadcast, BroadcastOutcome } from "./broadcasts.port";
import { resendBroadcasts } from "./broadcasts.resend";
import { d1DropAnnouncements } from "./drop-announcements.d1";
import { createDropAnnouncements } from "./drop-announcements.server";

const HOUR = 3_600_000;
const START = Date.parse("2027-03-01T10:00:00.000Z");
const RELEASE = "2027-03-05T18:00:00.000Z";

let shop: Shop;

async function announcedDrop() {
  const drop = await seedDrop(shop.payload, { releaseAt: RELEASE });
  let now = START;
  const sent: Broadcast[] = [];
  const next: BroadcastOutcome["result"][] = [];
  const storage = d1DropAnnouncements(env.DATABASE);

  /** What happens between rendering an email and sending it. */
  const meanwhile = {
    run: async () => {
      await Promise.resolve();
    },
  };

  const announcements = createDropAnnouncements({
    payload: shop.payload,
    storage: {
      ...storage,
      isApproved: async (...args) => {
        await meanwhile.run();

        return await storage.isApproved(...args);
      },
    },
    clock: { now: () => new Date(now) },
    siteUrl: "https://zeitless.com",
    broadcasts: {
      send: async (broadcast) => {
        await scheduler.wait(0);
        const result = next.shift() ?? "sent";

        if (result !== "sent") {
          return { result };
        }

        sent.push(broadcast);

        return { result, id: `broadcast-${sent.length}` };
      },
    },
  });

  return {
    ...announcements,
    drop,
    sent,
    next,
    meanwhile,
    at: (iso: string) => {
      now = Date.parse(iso);
    },
    status: async () => {
      const { status } = await announcements.readAnnouncement(drop.id);

      return status;
    },
    moveRelease: async (releaseAt: string) => {
      await shop.payload.update({
        collection: "drops",
        id: drop.id,
        data: { releaseAt },
        overrideAccess: true,
      });
    },
  };
}

describe("Drop Announcements", () => {
  beforeAll(async () => {
    shop = await openShop();
  });

  beforeEach(async () => {
    await env.DATABASE.prepare("DELETE FROM drop_announcements").run();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("show the Drop's Scheduled Pieces and its release time", async () => {
    const { drop, previewAnnouncement } = await announcedDrop();

    const [scheduled, draft] = await Promise.all([
      seedPiece(shop.payload, { state: "scheduled", drop: drop.id }),
      seedPiece(shop.payload, { state: "draft", drop: drop.id }),
    ]);

    const { subject, html, text } = await previewAnnouncement(drop.id);

    expect(subject).toMatch(/is released on Mar 5, 2027, 6:00\sPM UTC$/u);
    expect(html).toContain(`https://zeitless.com/pieces/${scheduled.slug}`);
    expect(html).not.toContain(`/pieces/${draft.slug}`);
    expect(text).toContain("{{{RESEND_UNSUBSCRIBE_URL}}}");
  });

  it("are sent once, however often Staff press the button", async () => {
    const { drop, sent, status, sendAnnouncement } = await announcedDrop();

    const outcomes = await Promise.allSettled([
      sendAnnouncement(drop.id),
      sendAnnouncement(drop.id),
    ]);

    expect(outcomes.map((outcome) => outcome.status).toSorted()).toStrictEqual([
      "fulfilled",
      "rejected",
    ]);
    await expect(sendAnnouncement(drop.id)).rejects.toThrow(/sent once/u);
    expect(sent).toHaveLength(1);
    await expect(status()).resolves.toBe("sent");
  });

  it("wait for their time, then go out once", async () => {
    const news = await announcedDrop();
    const sendAt = "2027-03-04T18:00:00.000Z";
    await news.scheduleAnnouncement(news.drop.id, new Date(sendAt));
    await news.runScheduledWork();

    expect(news.sent).toHaveLength(0);
    await expect(news.status()).resolves.toBe("scheduled");

    news.at(sendAt);
    await Promise.all([news.runScheduledWork(), news.runScheduledWork()]);
    await news.runScheduledWork();

    expect(news.sent).toHaveLength(1);
  });

  it("aren't sent with a release time Staff didn't approve", async () => {
    const news = await announcedDrop();
    const sendAt = "2027-03-04T18:00:00.000Z";
    await news.scheduleAnnouncement(news.drop.id, new Date(sendAt));
    await news.moveRelease("2027-03-06T18:00:00.000Z");
    news.at(sendAt);
    await news.runScheduledWork();

    expect(news.sent).toHaveLength(0);
    await expect(news.status()).resolves.toBe("moved");

    await news.scheduleAnnouncement(
      news.drop.id,
      new Date("2027-03-05T18:00:00.000Z")
    );

    await expect(news.status()).resolves.toBe("scheduled");
  });

  it("aren't sent when the release time changes while sending", async () => {
    const news = await announcedDrop();
    const sendAt = "2027-03-04T18:00:00.000Z";
    await news.scheduleAnnouncement(news.drop.id, new Date(sendAt));
    news.at(sendAt);
    news.meanwhile.run = async () => {
      await news.moveRelease("2027-03-06T18:00:00.000Z");
    };

    await news.runScheduledWork();
    await news.runScheduledWork();

    expect(news.sent).toHaveLength(0);
    await expect(news.status()).resolves.toBe("moved");
  });

  it("can't be sent at or after the release, or in the past", async () => {
    const news = await announcedDrop();
    const { drop, scheduleAnnouncement } = news;

    await expect(
      scheduleAnnouncement(drop.id, new Date(RELEASE))
    ).rejects.toThrow(/before the Drop is released/u);
    await expect(
      scheduleAnnouncement(drop.id, new Date(START - HOUR))
    ).rejects.toThrow(/future/u);

    news.at(RELEASE);

    await expect(news.sendAnnouncement(drop.id)).rejects.toThrow(
      /before the Drop is released/u
    );
    await expect(news.status()).resolves.toBe("closed");
    expect(news.sent).toHaveLength(0);
  });

  it("aren't sent once cancelled", async () => {
    const news = await announcedDrop();
    const sendAt = "2027-03-04T18:00:00.000Z";
    await news.scheduleAnnouncement(news.drop.id, new Date(sendAt));
    await news.cancelAnnouncement(news.drop.id);
    news.at(sendAt);
    await news.runScheduledWork();

    expect(news.sent).toHaveLength(0);
    await expect(news.status()).resolves.toBe("none");
  });

  it("are tried again by the next run when they certainly weren't sent", async () => {
    const news = await announcedDrop();
    const sendAt = "2027-03-04T18:00:00.000Z";
    await news.scheduleAnnouncement(news.drop.id, new Date(sendAt));
    news.at(sendAt);
    news.next.push("unsent");
    await news.runScheduledWork();

    expect(news.sent).toHaveLength(0);

    await news.runScheduledWork();

    expect(news.sent).toHaveLength(1);
  });

  it("don't go out later when Staff were told that sending failed", async () => {
    const news = await announcedDrop();
    news.next.push("unsent");

    await expect(news.sendAnnouncement(news.drop.id)).rejects.toThrow(
      /wasn't sent/u
    );

    await news.runScheduledWork();

    expect(news.sent).toHaveLength(0);
    await expect(news.status()).resolves.toBe("none");
  });

  it("stop for Staff to check when nobody knows if they were sent", async () => {
    const news = await announcedDrop();
    news.next.push("unknown");

    await expect(news.sendAnnouncement(news.drop.id)).rejects.toThrow(
      /Check Broadcasts in Resend/u
    );

    await expect(news.cancelAnnouncement(news.drop.id)).rejects.toThrow(
      /nothing left to cancel/u
    );

    news.at("2027-03-01T10:10:00.000Z");
    await news.runScheduledWork();

    expect(news.sent).toHaveLength(0);
    await expect(news.status()).resolves.toBe("unknown");

    await news.cancelAnnouncement(news.drop.id);

    await expect(news.status()).resolves.toBe("none");
  });

  it("can be tried on oneself without reaching anybody else", async () => {
    const { drop, sent, sendTest, status } = await announcedDrop();
    const sendEmail = vi.spyOn(shop.payload, "sendEmail");
    await sendTest(drop.id, "staff@example.com");

    expect(sendEmail).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        to: "staff@example.com",
        subject: expect.stringMatching(/^\[Test\] /u),
        html: expect.not.stringContaining("RESEND_UNSUBSCRIBE_URL"),
      })
    );
    expect(sent).toHaveLength(0);
    await expect(status()).resolves.toBe("none");
  });

  it("don't keep an unreleased Drop from being deleted", async () => {
    const news = await announcedDrop();
    await news.scheduleAnnouncement(
      news.drop.id,
      new Date("2027-03-04T18:00:00.000Z")
    );

    await expect(
      shop.payload.delete({
        collection: "drops",
        id: news.drop.id,
        overrideAccess: true,
      })
    ).resolves.toMatchObject({ id: news.drop.id });
  });

  it("are for Staff only", async () => {
    const { drop } = await announcedDrop();

    const requests = [
      ["GET", ""],
      ["GET", "/preview"],
      ["POST", "/test"],
      ["POST", "/schedule"],
      ["POST", "/send"],
      ["POST", "/cancel"],
    ] as const;

    const statuses = await Promise.all(
      requests.map(async ([method, path]) => {
        const { status } = await handleEndpoints({
          config,
          request: new Request(
            `http://localhost:3000/api/drops/${drop.id}/announcement${path}`,
            {
              method,
              headers: { "Content-Type": "application/json" },
              body:
                method === "POST"
                  ? JSON.stringify({ sendAt: "2027-03-04T18:00:00.000Z" })
                  : undefined,
            }
          ),
        });

        return status;
      })
    );

    expect(statuses).toStrictEqual(requests.map(() => 403));
  });
});

/** Answers Resend's API with these statuses in turn, and records what was asked. */
function fakeResend(...statuses: number[]) {
  const asked: { call: string; body: string }[] = [];

  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const request = new Request(input, init);
    const { pathname } = new URL(request.url);
    asked.push({
      call: `${request.method} ${pathname}`,
      body: await request.text(),
    });

    return Response.json({ id: "b1" }, { status: statuses.shift() ?? 500 });
  });

  return asked;
}

describe(resendBroadcasts, () => {
  const broadcasts = resendBroadcasts({
    apiKey: "re_test",
    segmentId: "seg",
    topicId: "topic",
    from: "Zeitless <orders@zeitless.com>",
  });

  const email = { name: "Drop", subject: "Drop", html: "<p>", text: "Drop" };
  const send = "POST /broadcasts/b1/send";

  beforeEach(() => {
    vi.spyOn(console, "error").mockReturnValue();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends to the segment, minus who opted out of the topic", async () => {
    const asked = fakeResend(200, 200);

    await expect(broadcasts.send(email)).resolves.toStrictEqual({
      result: "sent",
      id: "b1",
    });
    expect(asked.map(({ call }) => call)).toStrictEqual([
      "POST /broadcasts",
      send,
    ]);
    expect(JSON.parse(asked[0]?.body ?? "")).toStrictEqual({
      ...email,
      from: "Zeitless <orders@zeitless.com>",
      segment_id: "seg",
      topic_id: "topic",
    });
  });

  it("is certain that a deleted Broadcast wasn't sent", async () => {
    const asked = fakeResend(200, 500, 200);

    await expect(broadcasts.send(email)).resolves.toStrictEqual({
      result: "unsent",
    });
    expect(asked.at(-1)?.call).toBe("DELETE /broadcasts/b1");
  });

  it("isn't when it can't be deleted", async () => {
    fakeResend(200, 500, 422);

    await expect(broadcasts.send(email)).resolves.toStrictEqual({
      result: "unknown",
    });
  });

  it("sends nothing when the draft can't be created", async () => {
    const asked = fakeResend(422);

    await expect(broadcasts.send(email)).resolves.toStrictEqual({
      result: "unsent",
    });
    expect(asked).toHaveLength(1);
  });
});
