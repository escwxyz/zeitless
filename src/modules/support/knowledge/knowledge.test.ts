import {
  createExecutionContext,
  createMessageBatch,
  createScheduledController,
  getQueueResult,
} from "cloudflare:test";
import { env } from "cloudflare:workers";
import { getPayload } from "payload";
import type { BasePayload } from "payload";
import { afterEach, beforeAll, describe, expect, it, vi } from "vite-plus/test";

import { asSupport } from "@/modules/support/support.access";
import { searchWords } from "@/modules/system/search/search-text";
import config from "@/payload.config";
import { seedPiece } from "@/test/shop";
import worker from "@/test/worker";

import type { KnowledgeIndex } from "./knowledge-index.port";
import { createKnowledgeSearch } from "./knowledge-search.server";
import { updateKnowledge } from "./knowledge.queue";
import type { KnowledgeMessage } from "./knowledge.schema";
import { overrideKnowledgeDeps } from "./runtime.server";

const NOW = new Date().toISOString();
const LATER = "2099-01-01T00:00:00.000Z";

let payload: BasePayload;

/** An index that finds passages sharing a word with the query, as if words were meanings. */
function fakeIndex() {
  const passages = new Map<string, string>();
  let isDown = false;
  let puts = 0;

  const work = async () => {
    await scheduler.wait(0);

    if (isDown) {
      throw new Error("Vectorize is down");
    }
  };

  const index: KnowledgeIndex = {
    async put(added) {
      await work();
      puts += 1;

      for (const { id, text } of added) {
        passages.set(id, text);
      }
    },
    async remove(ids) {
      await work();

      for (const id of ids) {
        passages.delete(id);
      }
    },
    async nearest(query) {
      await work();
      const words = searchWords(query);

      return [...passages]
        .flatMap(([id, text]) => {
          const score = words.filter((word) =>
            text.toLowerCase().includes(word)
          ).length;

          return score === 0 ? [] : [{ id, score }];
        })
        .toSorted((one, other) => other.score - one.score)
        .map(({ id }) => id);
    },
  };

  return {
    index,
    passages,
    puts: () => puts,
    setDown: (down: boolean) => {
      isDown = down;
    },
    /** The texts the index holds of a document. */
    of: (id: string) =>
      [...passages].flatMap(([key, text]) => (key.includes(id) ? [text] : [])),
  };
}

let queued: KnowledgeMessage[] = [];
let index = fakeIndex();

const queue = {
  send: async (message: KnowledgeMessage) => {
    await scheduler.wait(0);
    queued.push(message);

    return { metadata: { metrics: { backlogCount: 0, backlogBytes: 0 } } };
  },
  sendBatch: async (
    messages: Iterable<MessageSendRequest<KnowledgeMessage>>
  ) => {
    await scheduler.wait(0);
    queued.push(...[...messages].map(({ body }) => body));

    return { metadata: { metrics: { backlogCount: 0, backlogBytes: 0 } } };
  },
};

async function consume(messages: readonly KnowledgeMessage[]) {
  const batch = createMessageBatch<KnowledgeMessage>(
    "zeitless-indexing",
    messages.map((body, position) => ({
      id: `${position}`,
      timestamp: new Date(),
      attempts: 1,
      body,
    }))
  );

  await updateKnowledge(batch, payload, { index: index.index, queue });

  return await getQueueResult(batch, createExecutionContext());
}

/** Delivers what is queued, and what that queues in turn. */
async function deliver(rounds = 4): Promise<void> {
  // Hooks queue without holding up the save
  await scheduler.wait(20);
  const messages = queued;
  queued = [];

  if (messages.length > 0 && rounds > 0) {
    await consume(messages);
    await deliver(rounds - 1);
  }
}

async function night() {
  await worker.scheduled(
    createScheduledController({ cron: "17 2 * * *" }),
    env,
    createExecutionContext()
  );
  await deliver();
}

const search = async (query: string, withIndex = true) =>
  await createKnowledgeSearch(payload, {
    db: env.DATABASE,
    index: withIndex ? index.index : null,
    pricing: { currency: "EUR", rate: 1 },
  }).find(query);

const titlesFor = async (query: string) => {
  const { pages } = await search(query);

  return pages.map(({ title }) => title);
};

const createFaq = async (question: string, answer: string) =>
  await payload.create({
    collection: "faqs",
    data: { question, answer },
    ...asSupport,
  });

const createBrand = async (name: string, description = "A label.") =>
  await payload.create({
    collection: "brands",
    data: { name, slug: crypto.randomUUID(), description },
    ...asSupport,
  });

async function createPiece(
  title: string,
  brand: string,
  state: "available" | "draft" = "available"
) {
  const { id } = await seedPiece(payload, { state });

  await payload.update({
    collection: "pieces",
    id,
    data: { title, brands: [brand], cost: 123_456 },
    ...asSupport,
  });

  return id;
}

/** Checkouts and Orders move Pieces like this, without any hook noticing. */
const setState = async (id: string, state: string) =>
  await env.DATABASE.prepare("UPDATE pieces SET state = ? WHERE id = ?")
    .bind(state, id)
    .run();

const richText = (text: string) => ({
  root: {
    type: "root" as const,
    version: 1,
    direction: null,
    format: "" as const,
    indent: 0,
    children: [
      {
        type: "paragraph" as const,
        version: 1,
        direction: null,
        format: "" as const,
        indent: 0,
        textFormat: 0,
        textStyle: "",
        children: [
          {
            type: "text" as const,
            version: 1,
            text,
            detail: 0,
            format: 0,
            mode: "normal" as const,
            style: "",
          },
        ],
      },
    ],
  },
});

describe("The Assistant's knowledge", () => {
  let cover: string;

  beforeAll(async () => {
    payload = await getPayload({ config });
    overrideKnowledgeDeps({ queue });
    cover = crypto.randomUUID();
    await env.DATABASE.prepare(
      "INSERT INTO images (id, alt) VALUES (?, 'Cover')"
    )
      .bind(cover)
      .run();
  });

  afterEach(async () => {
    await scheduler.wait(20);
    queued = [];
    index = fakeIndex();
    await env.DATABASE.batch(
      ["indexed_documents", "faqs", "search", "articles"].map((table) =>
        env.DATABASE.prepare(`DELETE FROM ${table}`)
      )
    );
    await env.DATABASE.prepare("UPDATE pieces SET state = 'draft'").run();
  });

  const createArticle = async (
    title: string,
    text: string,
    status: "draft" | "published",
    publishedAt = NOW
  ) =>
    await payload.create({
      collection: "articles",
      data: {
        title,
        slug: crypto.randomUUID(),
        excerpt: "An excerpt.",
        cover,
        content: richText(text),
        publishedAt,
        _status: status,
      },
      draft: status === "draft",
      ...asSupport,
    });

  it("follows an FAQ from its first save to its deletion", async () => {
    const { id } = await createFaq("Do you ship to Norway?", "Yes, by DHL.");
    await deliver();

    expect(index.of(id)).toStrictEqual([
      "Do you ship to Norway?\nYes, by DHL.",
    ]);
    await expect(search("norway")).resolves.toStrictEqual({
      pieces: [],
      pages: [
        {
          collection: "faqs",
          title: "Do you ship to Norway?",
          path: null,
          text: "Do you ship to Norway?\nYes, by DHL.",
        },
      ],
    });

    await payload.update({
      collection: "faqs",
      id,
      data: { answer: "Not anymore." },
      ...asSupport,
    });
    await deliver();

    expect(index.of(id)).toStrictEqual([
      "Do you ship to Norway?\nNot anymore.",
    ]);

    await payload.delete({ collection: "faqs", id, ...asSupport });
    await deliver();

    expect(index.passages.size).toBe(0);
    await expect(search("norway")).resolves.toStrictEqual({
      pieces: [],
      pages: [],
    });
  });

  it("answers with what a page says now, even before it is indexed again", async () => {
    const { id } = await createFaq("Do you repair zips?", "Yes.");
    await deliver();
    await payload.update({
      collection: "faqs",
      id,
      data: { answer: "No." },
      ...asSupport,
    });

    const { pages } = await search("zips");

    expect(pages.map(({ text }) => text)).toStrictEqual([
      "Do you repair zips?\nNo.",
    ]);
  });

  it("saves even when neither the Queue nor the index works", async () => {
    const failing = vi
      .spyOn(queue, "send")
      .mockRejectedValue(new Error("Down"));

    const { id } = await createFaq("Are you open?", "Always.");
    await scheduler.wait(20);
    failing.mockRestore();

    expect(index.passages.size).toBe(0);

    // The night finds it, and retries when the index is down
    index.setDown(true);
    await night();

    expect(index.passages.size).toBe(0);

    index.setDown(false);
    await night();

    expect(index.of(id)).toHaveLength(1);
  });

  it("stays correct when messages repeat or a deletion comes too late", async () => {
    const { id } = await createFaq("Is it real?", "Yes.");
    const message = { kind: "document", collection: "faqs", id } as const;
    queued = [];

    const { explicitAcks } = await consume([message, message, message]);

    expect(explicitAcks).toStrictEqual(["0", "1", "2"]);
    expect(index.puts()).toBe(1);

    await consume([message]);

    expect(index.puts()).toBe(1);

    await payload.delete({ collection: "faqs", id, ...asSupport });
    await consume([message]);
    await consume([message]);

    expect(index.passages.size).toBe(0);
  });

  it("retries only the document that failed, and cleans up after it", async () => {
    const { id } = await createFaq("Is it down?", "Yes.");
    const message = { kind: "document", collection: "faqs", id } as const;
    const gone = { ...message, id: "gone" };
    index.setDown(true);

    const result = await consume([message, gone]);

    expect(result.retryMessages.map(({ msgId }) => msgId)).toStrictEqual(["0"]);
    expect(result.explicitAcks).toStrictEqual(["1"]);

    index.setDown(false);
    await consume([message]);

    expect(index.of(id)).toHaveLength(1);
  });

  it("removes the passages a shorter text no longer has", async () => {
    const long = Array.from({ length: 6 }, () => `${"x".repeat(600)}.`);
    const { id } = await createArticle("Wool", long.join(" "), "published");
    await deliver();

    expect(index.of(id).length).toBeGreaterThan(2);

    await payload.update({
      collection: "articles",
      id,
      data: { content: richText("Wash it cold.") },
      ...asSupport,
    });
    await deliver();

    expect(index.of(id)).toStrictEqual(["Wool\nAn excerpt.\nWash it cold."]);
  });

  it("never finds a draft, an unpublished Article or one from the future", async () => {
    const { id } = await createArticle("Linen", "Iron it damp.", "published");
    await createArticle("Linen draft", "Secret linen.", "draft");
    await createArticle("Linen soon", "Future linen.", "published", LATER);
    await deliver();

    await expect(titlesFor("linen")).resolves.toStrictEqual(["Linen"]);

    // Changes to a published Article wait in a draft
    await payload.update({
      collection: "articles",
      id,
      data: { title: "Linen, unfinished", _status: "draft" },
      draft: true,
      ...asSupport,
    });
    await deliver();

    await expect(titlesFor("linen")).resolves.toStrictEqual(["Linen"]);

    await payload.update({
      collection: "articles",
      id,
      data: { _status: "draft" },
      ...asSupport,
    });

    await expect(titlesFor("linen")).resolves.toStrictEqual([]);

    await deliver();

    expect(index.of(id)).toStrictEqual([]);
  });

  it("finds Pieces for sale and nothing of a Draft or a Cost", async () => {
    const { id: brand } = await createBrand("Stone Island");
    const id = await createPiece("Ghost Parka", brand);
    const draft = await createPiece("Ghost Draft", brand, "draft");
    await deliver();

    expect(index.of(id)).toStrictEqual([
      expect.stringContaining("Stone Island"),
    ]);
    expect(index.of(draft)).toStrictEqual([]);

    const found = await search("ghost");

    expect(found.pieces.map((piece) => piece.id)).toStrictEqual([id]);
    expect(JSON.stringify([found, ...index.passages])).not.toContain("123456");

    // Sold a moment ago, so still in the index
    await setState(id, "sold");

    await expect(search("ghost")).resolves.toMatchObject({ pieces: [] });
  });

  it("follows Pieces that Orders sold and brought back, every night", async () => {
    const { id: brand } = await createBrand("C.P. Company");
    const id = await createPiece("Goggle Jacket", brand);
    await deliver();
    await setState(id, "sold");
    await night();

    expect(index.of(id)).toStrictEqual([]);

    await setState(id, "available");
    await night();

    expect(index.of(id)).toHaveLength(1);

    const puts = index.puts();
    await night();

    expect(index.puts()).toBe(puts);
  });

  it("indexes the Pieces of a renamed Brand again, for both kinds of search", async () => {
    const { id: brand } = await createBrand("Acronim");
    const id = await createPiece("Third Arm Jacket", brand);
    await deliver();

    await payload.update({
      collection: "brands",
      id: brand,
      data: { name: "Acronym" },
      ...asSupport,
    });
    await deliver();

    expect(index.of(id)[0]).toContain("Acronym");

    const { pieces } = await search("acronym", false);

    expect(pieces.map((piece) => piece.id)).toStrictEqual([id]);
    await expect(search("acronim", false)).resolves.toMatchObject({
      pieces: [],
    });
  });

  it("puts what fits by meaning and by name first", async () => {
    const { id: brand } = await createBrand("Veilance");
    const both = await createPiece("Monitor Coat", brand);
    const { id: other } = await createBrand("Unrelated");
    await createPiece("Coat", other);
    await deliver();

    const { pieces } = await search("veilance coat");

    expect(pieces[0]?.id).toBe(both);
  });

  it("falls back to names when the index doesn't answer", async () => {
    const { id: brand } = await createBrand("Goldwin");
    const id = await createPiece("Enduro Shell", brand);
    await createFaq("What does Goldwin make?", "Ski wear.");
    await deliver();
    index.setDown(true);

    await expect(search("goldwin")).resolves.toMatchObject({
      pieces: [{ id }],
      pages: expect.arrayContaining([
        expect.objectContaining({ title: "Goldwin" }),
        expect.objectContaining({ title: "What does Goldwin make?" }),
      ]),
    });

    index.setDown(false);
    vi.spyOn(index.index, "nearest").mockImplementation(async () => {
      await scheduler.wait(60_000);

      return [];
    });

    await expect(search("goldwin")).resolves.toMatchObject({
      pieces: [{ id }],
    });
  });

  it("finds a Legal Page once it is written", async () => {
    await expect(search("imprint")).resolves.toMatchObject({ pages: [] });

    await payload.updateGlobal({
      slug: "imprint",
      data: { title: "Imprint", content: richText("Zeitless, Berlin.") },
      ...asSupport,
    });
    await deliver();

    await expect(search("berlin")).resolves.toMatchObject({
      pages: [
        {
          collection: "legal-pages",
          path: "/legal/imprint",
          text: "Imprint\nZeitless, Berlin.",
        },
      ],
    });
    await expect(search("imprint", false)).resolves.toMatchObject({
      pages: [{ title: "Imprint" }],
    });
  });

  it("indexes everything that is already there at once", async () => {
    const { id: brand } = await createBrand("Snow Peak", "Camping gear.");
    const piece = await createPiece("Fire Coat", brand);
    const { id: faq } = await createFaq("Where are you?", "Berlin.");
    // As if it was all there before the index
    await scheduler.wait(20);
    queued = [];

    await night();

    expect(index.of(brand)).toStrictEqual(["Snow Peak\nCamping gear."]);
    expect(index.of(piece)).toHaveLength(1);
    expect(index.of(faq)).toHaveLength(1);
  });
});
