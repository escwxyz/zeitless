import { toolDefinition } from "@tanstack/ai";
import type { BasePayload } from "payload";
import { z } from "zod";

import { asVisitor } from "@/lib/visitor.access";
import { PIECE_FIELDS } from "@/modules/ecommerce/catalogue/piece-view";
import type { PieceView } from "@/modules/ecommerce/catalogue/piece-view";
import { pieceViews } from "@/modules/ecommerce/catalogue/piece-view.server";
import { accountOrders } from "@/modules/ecommerce/orders/account-orders.server";
import { formatMoney } from "@/modules/ecommerce/pricing/money";
import {
  countryName,
  isCountryCode,
} from "@/modules/ecommerce/shipping/countries";
import { shippingFor } from "@/modules/ecommerce/shipping/shipping-zones.server";
import type { Pricing } from "@/modules/support/knowledge/documents.server";
import type { Found } from "@/modules/support/knowledge/knowledge-search.server";

import {
  clip,
  estimateTokens,
  MAX_QUERY_LENGTH,
  MAX_SEARCHES,
  ROOM,
} from "./assistant-limits";
import { orderFacts } from "./order-facts";
import { pieceFacts, pieceLine } from "./piece-facts";

const MAX_ORDERS = 5;

const NOTHING_FOUND =
  "Nothing found. Try other key words once, or say that you don't know.";

/** The Piece a path leads to, as a visitor sees it. */
export async function readPiece(
  payload: BasePayload,
  path: string,
  pricing: Pricing
): Promise<PieceView | null> {
  const slug = /^(?:.*\/pieces\/)?(?<slug>[^/?#]+)/u.exec(path)?.groups?.slug;

  if (slug === undefined) {
    return null;
  }

  const { docs } = await payload.find({
    collection: "pieces",
    where: { slug: { equals: slug } },
    select: PIECE_FIELDS,
    depth: 0,
    limit: 1,
    ...asVisitor,
  });

  const [piece] = await pieceViews(payload, docs, pricing);

  return piece ?? null;
}

const foundText = ({ pages, pieces }: Found) =>
  [
    ...pieces.map(pieceLine),
    ...pages.map(
      ({ path, text, title }) =>
        `\nFrom ${path === null ? `“${title}”` : `[${title}](${path})`}:\n${text}`
    ),
  ].join("\n");

export interface AssistantToolsDeps {
  payload: BasePayload;
  search: (query: string) => Promise<Found>;
  pricing: Pricing;
  /** Whose Orders it may read, or `null` for nobody's. The model has no say in it. */
  accountId: string | null;
  onSearch: () => void;
  onLookup: (lookup: string) => void;
  /** Hears everything the model gets to read. */
  onResult: (text: string) => void;
}

/** All the Assistant can do: look things up. It gets text back, as much as an answer has room for. */
export function assistantTools({
  accountId,
  onLookup,
  onResult,
  onSearch,
  payload,
  pricing,
  search,
}: AssistantToolsDeps) {
  let searches = 0;
  let room: number = ROOM.lookups;

  const fitted = (text: string): string => {
    if (room <= 0) {
      return "That was all you can look up. Answer with what you have.";
    }

    const result = clip(text, Math.min(room, ROOM.lookup));
    room -= estimateTokens(result);
    onResult(result);

    return result;
  };

  const searchShop = toolDefinition({
    name: "search_shop",
    description:
      "Finds Pieces for sale and passages from the shop's FAQs, brands, Journal and legal pages, such as on shipping, returns, payment or privacy. Works best with two to four English key words, not a sentence.",
    inputSchema: z.object({
      query: z.string().meta({ description: "Key words, such as “wool coat”" }),
    }),
  }).server(async ({ query }) => {
    if (searches === MAX_SEARCHES) {
      return "That was the last search. Answer with what you have.";
    }

    searches += 1;
    onSearch();

    const words = query.slice(0, MAX_QUERY_LENGTH);
    onLookup(`Searched for “${words}”`);

    const text = foundText(await search(words));

    return fitted(text === "" ? NOTHING_FOUND : text);
  });

  const readPieceTool = toolDefinition({
    name: "read_piece",
    description:
      "Everything about one Piece: price, availability, condition, measurements and description.",
    inputSchema: z.object({
      path: z.string().meta({ description: "Its path, such as /pieces/coat" }),
    }),
  }).server(async ({ path }) => {
    const piece = await readPiece(payload, path, pricing);
    onLookup(
      `Read ${piece === null ? "a Piece it couldn't find" : piece.title}`
    );

    return fitted(piece === null ? NOTHING_FOUND : pieceFacts(piece));
  });

  const getShippingRate = toolDefinition({
    name: "get_shipping_rate",
    description:
      "For one country: whether the shop ships there, what it costs, and whether customs, import duties or taxes are due. Only this knows, not search_shop. How long delivery takes is the other way round.",
    inputSchema: z.object({
      country: z
        .string()
        .meta({ description: "Two-letter ISO country code, such as DE" }),
    }),
  }).server(async ({ country }) => {
    const code = country.trim().toUpperCase();

    if (!isCountryCode(code)) {
      return "Unknown country. Use its two-letter ISO code.";
    }

    const name = countryName(code);
    onLookup(`Read the Shipping Rate for ${name}`);

    const destination = await shippingFor(payload, code, asVisitor);

    if (destination === null) {
      return fitted(`The shop doesn't ship to ${name}.`);
    }

    const { dutiesOnDelivery, shipping } = destination.quote(pricing);

    return fitted(
      `Shipping to ${name} costs ${formatMoney(shipping)} for a whole Order. ${
        dutiesOnDelivery
          ? "Import duties and taxes may be due on delivery, paid by the Customer."
          : "No import duties are due."
      }`
    );
  });

  const readOrders =
    accountId === null
      ? []
      : [
          toolDefinition({
            name: "read_orders",
            description:
              "The visitor's own latest Orders: state, Pieces, shipping and tracking.",
            inputSchema: z.object({}),
          }).server(async () => {
            onLookup("Read their Orders");
            const orders = await accountOrders(payload, accountId);

            return fitted(
              orders.length === 0
                ? "This Account has no Orders. One placed without signing in opens with the private link in its confirmation email."
                : orders.slice(0, MAX_ORDERS).map(orderFacts).join("\n\n")
            );
          }),
        ];

  return [searchShop, readPieceTool, getShippingRate, ...readOrders];
}
