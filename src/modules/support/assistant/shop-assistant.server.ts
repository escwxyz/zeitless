import type { ModelMessage } from "@tanstack/ai";
import type { BasePayload } from "payload";

import { BASE_CURRENCY } from "@/modules/ecommerce/pricing/currencies";
import type { Currency } from "@/modules/ecommerce/pricing/currencies";
import { offeredCurrencies } from "@/modules/ecommerce/pricing/offered-currencies.server";
import type { Pricing } from "@/modules/support/knowledge/documents.server";
import { createKnowledgeSearch } from "@/modules/support/knowledge/knowledge-search.server";
import type { KnowledgeSearchDeps } from "@/modules/support/knowledge/knowledge-search.server";
import { supportDeps } from "@/modules/support/runtime.server";
import { readSite } from "@/modules/system/site/site.server";

import { clip, estimateTokens, ROOM, searchNeurons } from "./assistant-limits";
import { assistantTools, readPiece } from "./assistant-tools.server";
import type { Assistant, AssistantTurn } from "./assistant.port";
import { instructions, lastMessage, STAFF_MARK } from "./instructions";
import { linksTo, withKnownLinks } from "./known-links";
import { askModel } from "./model.workers-ai";
import type { ModelRunner } from "./model.workers-ai";
import { pieceFacts } from "./piece-facts";

/** A message without the marks that only the shop may set. */
const plain = (text: string) =>
  text.replaceAll(/\[staff\]|<\/?visitor>/giu, "(…)");

const messageOf = ({ author, text }: AssistantTurn): ModelMessage => ({
  role: author === "visitor" ? "user" : "assistant",
  content: author === "staff" ? `${STAFF_MARK} ${text}` : plain(text),
});

/** As much of the Conversation as there is room for, starting from its end. */
export function recentMessages(
  turns: readonly AssistantTurn[]
): ModelMessage[] {
  const messages: ModelMessage[] = [];
  let room: number = ROOM.history;

  for (const turn of turns.toReversed()) {
    room -= ROOM.message;

    if (room <= 0) {
      break;
    }

    const text = clip(turn.text, room);
    room -= estimateTokens(text);
    messages.unshift(
      // The first one here is what the visitor just asked
      messages.length === 0
        ? { role: "user", content: lastMessage(plain(text)) }
        : messageOf({ ...turn, text })
    );
  }

  return messages;
}

const PIECE_PATH = /^\/pieces\/[^/?#]+/u;

const PIECE_LINKS = /\]\((?<path>\/pieces\/[^\s)]+)\)/gu;

const MAX_MENTIONED = 3;

/** The Pieces the Assistant linked to last, which the visitor may ask more about. */
function lastMentioned(turns: readonly AssistantTurn[]): string[] {
  const paths = turns
    .filter(({ author }) => author === "assistant")
    .flatMap(({ text }) =>
      [...text.matchAll(PIECE_LINKS)].flatMap(
        ({ groups }) => groups?.path ?? []
      )
    );

  return [...new Set(paths.toReversed())].slice(0, MAX_MENTIONED);
}

async function pricingIn(
  payload: BasePayload,
  currency: Currency
): Promise<Pricing> {
  const offered = await offeredCurrencies(payload);
  const rate = offered.get(currency);

  return rate === undefined
    ? { currency: BASE_CURRENCY, rate: 1 }
    : { currency, rate };
}

export interface ShopAssistantDeps extends Omit<
  KnowledgeSearchDeps,
  "pricing"
> {
  ai: ModelRunner;
  payload: BasePayload;
  guidance: string | null;
}

/** Answers with a model that knows what the shop publishes, and the visitor's own Orders. */
export const shopAssistant = ({
  ai,
  db,
  guidance,
  index,
  payload,
}: ShopAssistantDeps): Assistant => ({
  async *answer({
    accountId,
    conversationId,
    onLookup,
    onSpent,
    place,
    signal,
    turns,
  }) {
    const [site, pricing] = await Promise.all([
      readSite(payload),
      pricingIn(payload, place.currency),
    ]);

    const onPage = PIECE_PATH.exec(place.page)?.[0];

    const [piece, ...mentioned] = await Promise.all(
      [
        onPage ?? null,
        ...lastMentioned(turns).filter((path) => path !== onPage),
      ].map(async (path) => {
        const found =
          path === null ? null : await readPiece(payload, path, pricing);

        return found === null ? null : clip(pieceFacts(found), ROOM.piece);
      })
    );

    let modelNeurons = 0;
    let searches = 0;

    const report = () => {
      onSpent({ neurons: modelNeurons + searchNeurons(searches), searches });
    };

    const told = instructions({
      shop: site,
      guidance,
      now: supportDeps().clock.now(),
      isSignedIn: accountId !== null,
      place: { ...place, currency: pricing.currency },
      piece: piece ?? null,
      mentioned: mentioned.filter((facts) => facts !== null),
    });

    // Everything it has read, which is where its links have to come from
    const known = [told, ...turns.map(({ text }) => text)];

    const deltas = askModel(ai, {
      conversationId,
      instructions: told,
      messages: recentMessages(turns),
      tools: assistantTools({
        payload,
        search: createKnowledgeSearch(payload, { db, index, pricing }).find,
        pricing,
        accountId,
        onLookup,
        onResult: (text) => {
          known.push(text);
        },
        onSearch: () => {
          searches += 1;
          report();
        },
      }),
      signal,
      onNeurons: (neurons) => {
        modelNeurons = neurons;
        report();
      },
    });

    yield* withKnownLinks(deltas, (path) =>
      known.some((text) => linksTo(text, path))
    );
  },
});
