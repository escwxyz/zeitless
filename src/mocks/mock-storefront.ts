/**
 * The storefront's server data, made from `fixtures.ts` in exactly the shapes the real server
 * functions return. Pure: no Payload, no request. Remove with the rest of `src/mocks`.
 */

import { MINUTE_MS } from "@/lib/clock";
import type { CatalogueFilters } from "@/modules/ecommerce/catalogue/catalogue.schema";
import { PIECE_STATE_LABELS } from "@/modules/ecommerce/catalogue/piece-state";
import type {
  DropSummary,
  PieceView,
} from "@/modules/ecommerce/catalogue/piece-view";
import type { OrderView } from "@/modules/ecommerce/orders/order-view.server";
import {
  BASE_CURRENCY,
  isCurrency,
} from "@/modules/ecommerce/pricing/currencies";
import type { Currency } from "@/modules/ecommerce/pricing/currencies";
import type { Money } from "@/modules/ecommerce/pricing/money";
import { convertedPrice } from "@/modules/ecommerce/pricing/prices";
import { EU_COUNTRIES } from "@/modules/ecommerce/shipping/countries";

import {
  MOCK_BRANDS,
  MOCK_CATEGORIES,
  MOCK_DROPS,
  MOCK_PIECES,
  MOCK_STYLES,
} from "./fixtures";
import type { MockDrop, MockPiece } from "./fixtures";
import { mockPiecePhotos } from "./piece-photos";

const PAGE_SIZE = 24;
const HOUR_MS = 60 * MINUTE_MS;

/** Exchange Rates as Staff might keep them. */
const MOCK_RATES = new Map<Currency, number>([
  [BASE_CURRENCY, 1],
  ["USD", 1.08],
  ["GBP", 0.86],
  ["CHF", 0.95],
  ["SEK", 11.4],
]);

export interface MockPricing {
  currency: Currency;
  currencies: Currency[];
  rate: number;
}

export function mockPricing(chosen: string | undefined): MockPricing {
  const currency =
    isCurrency(chosen) && MOCK_RATES.has(chosen) ? chosen : BASE_CURRENCY;

  return {
    currency,
    currencies: [...MOCK_RATES.keys()],
    rate: MOCK_RATES.get(currency) ?? 1,
  };
}

export const slugify = (value: string) =>
  value
    .toLowerCase()
    .replaceAll("&", "and")
    .replaceAll(/[^a-z0-9]+/gu, "-")
    .replaceAll(/^-|-$/gu, "");

/** Times are anchored to the start of the hour, so countdowns hold still across reloads. */
const anchor = (now: number) => Math.floor(now / HOUR_MS) * HOUR_MS;

function dropSummary(drop: MockDrop, now: number): DropSummary {
  const releaseAt = new Date(
    anchor(now) + drop.releaseInHours * HOUR_MS
  ).toISOString();

  return {
    name: drop.name,
    slug: drop.slug,
    releaseAt,
    releasedAt: drop.releaseInHours <= 0 ? releaseAt : null,
  };
}

const CONDITION_LABELS: Record<MockPiece["condition"], string> = {
  deadstock: "Deadstock",
  "like-new": "Like new",
  good: "Good",
  worn: "Worn",
};

const FIT_LABELS: Record<MockPiece["fit"], string> = {
  menswear: "Menswear",
  womenswear: "Womenswear",
  unisex: "Unisex",
};

const PRICED = new Set(["scheduled", "available", "held"]);

const mockId = (slug: string) => `mock_${slug}`;

export function mockPieceView(
  piece: MockPiece,
  pricing: MockPricing,
  now = Date.now()
): PieceView {
  const priced = PRICED.has(piece.state);

  const money = (cents: number | undefined): Money | null =>
    priced && cents !== undefined
      ? {
          amount: convertedPrice(cents, pricing.currency, pricing.rate),
          currency: pricing.currency,
        }
      : null;

  const drop = MOCK_DROPS.find(({ slug }) => slug === piece.drop);

  return {
    id: mockId(piece.slug),
    slug: piece.slug,
    title: piece.title,
    state: piece.state,
    stateLabel: PIECE_STATE_LABELS[piece.state],
    photos: mockPiecePhotos(piece),
    brands: piece.brands,
    category: piece.category,
    styles: piece.styles,
    season: piece.season,
    era: piece.era,
    sizeLabel: piece.sizeLabel,
    condition: CONDITION_LABELS[piece.condition],
    conditionNote: piece.conditionNote,
    fit: FIT_LABELS[piece.fit],
    measurements: piece.measurements,
    description: piece.description,
    price: money(piece.price),
    previousPrice: money(piece.previousPrice),
    reserved: piece.state === "held",
    buyable: piece.state === "available",
    drop: drop === undefined ? null : dropSummary(drop, now),
  };
}

function page<T>(items: readonly T[], pageNumber = 1) {
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));

  return {
    items: items.slice((pageNumber - 1) * PAGE_SIZE, pageNumber * PAGE_SIZE),
    pagination: {
      page: pageNumber,
      totalPages,
      totalPieces: items.length,
    },
  };
}

const facet = (names: readonly string[]) =>
  names.map((name) => ({ value: slugify(name), label: name }));

function matches(piece: MockPiece, filters: CatalogueFilters): boolean {
  const checks = [
    filters.brand === undefined ||
      piece.brands.some((brand) => slugify(brand) === filters.brand),
    filters.category === undefined ||
      slugify(piece.category) === filters.category,
    filters.style === undefined ||
      piece.styles.some((style) => slugify(style) === filters.style),
    filters.season === undefined ||
      piece.season?.toLowerCase() === filters.season,
    filters.era === undefined || piece.era === filters.era,
    filters.size === undefined || piece.sizeLabel === filters.size,
    filters.condition === undefined || piece.condition === filters.condition,
    filters.fit === undefined || piece.fit === filters.fit,
  ];

  return checks.every(Boolean);
}

/**
 * Like `getCatalogue`. The archive holds only Sold and Retired Pieces here: the Logbook needs
 * the live catalogue to do the same before the storefront is wired up.
 */
export function mockCatalogue(filters: CatalogueFilters, pricing: MockPricing) {
  const visible =
    filters.archive === true
      ? ["sold", "retired"]
      : ["available", "held", "scheduled"];

  const found = MOCK_PIECES.filter(
    (piece) => visible.includes(piece.state) && matches(piece, filters)
  );

  const { items, pagination } = page(found, filters.page);

  return {
    pieces: items.map((piece) => mockPieceView(piece, pricing)),
    pagination,
    ...pricing,
    facets: {
      brands: facet(MOCK_BRANDS),
      categories: facet(MOCK_CATEGORIES),
      styles: facet(MOCK_STYLES),
    },
  };
}

export function mockPiece(slug: string, pricing: MockPricing) {
  const found = MOCK_PIECES.find((piece) => piece.slug === slug);

  return found === undefined
    ? null
    : { piece: mockPieceView(found, pricing), ...pricing };
}

export function mockDrop(
  slug: string,
  pageNumber: number | undefined,
  pricing: MockPricing,
  now = Date.now()
) {
  const drop = MOCK_DROPS.find((candidate) => candidate.slug === slug);

  if (drop === undefined) {
    return null;
  }

  const summary = dropSummary(drop, now);

  const { items, pagination } = page(
    MOCK_PIECES.filter((piece) => piece.drop === slug).toSorted((a, b) =>
      a.title.localeCompare(b.title)
    ),
    pageNumber
  );

  return {
    drop: {
      id: `mock_drop_${drop.slug}`,
      name: drop.name,
      description: drop.description,
      releaseAt: summary.releaseAt,
      released: summary.releasedAt !== null,
      dropLimit: drop.dropLimit,
    },
    pieces: items.map((piece) => mockPieceView(piece, pricing, now)),
    pagination,
    ...pricing,
  };
}

export function mockCart(ids: readonly string[], pricing: MockPricing) {
  return {
    pieces: MOCK_PIECES.filter((piece) => ids.includes(mockId(piece.slug))).map(
      (piece) => mockPieceView(piece, pricing)
    ),
    ...pricing,
  };
}

const ZONES = [
  { name: "Germany", rate: 590, countries: new Set(["DE"]) },
  { name: "EU", rate: 1290, countries: EU_COUNTRIES },
  {
    name: "Europe outside the EU",
    rate: 1990,
    countries: new Set(["GB", "CH", "NO", "IS", "LI"]),
  },
  { name: "North America", rate: 2900, countries: new Set(["US", "CA"]) },
  { name: "Rest of world", rate: 3900, countries: null },
];

/** Like `getShippingQuote`. */
export function mockShippingQuote(country: string, pricing: MockPricing) {
  const zone = ZONES.find(
    ({ countries }) => countries === null || countries.has(country)
  );

  return zone === undefined
    ? null
    : {
        zone: zone.name,
        shipping: {
          amount: convertedPrice(zone.rate, pricing.currency, pricing.rate),
          currency: pricing.currency,
        },
        dutiesOnDelivery: !EU_COUNTRIES.has(country),
      };
}

/** The HUD's status line: how many Pieces are on the Line, and the next Drop. */
export function mockShopStatus(now = Date.now()) {
  const [next] = MOCK_DROPS.filter((drop) => drop.releaseInHours > 0).toSorted(
    (a, b) => a.releaseInHours - b.releaseInHours
  );

  return {
    piecesOnLine: MOCK_PIECES.filter(
      (piece) => piece.state === "available" || piece.state === "held"
    ).length,
    nextDrop: next === undefined ? null : dropSummary(next, now),
  };
}

const ADDRESS: OrderView["shippingAddress"] = {
  name: "Sam Brenner",
  line1: "Lindenstraße 12",
  postalCode: "10969",
  city: "Berlin",
  country: "DE",
};

const MOCK_ORDER_STATES = [
  "paid",
  "confirmed",
  "partial",
  "shipped",
  "delivered",
  "cancelled",
] as const;

type MockOrderKind = (typeof MOCK_ORDER_STATES)[number];

/** Private Order links for every state, for building Dispatch: `/orders/demo-<state>-link`. */
export const MOCK_ORDER_TOKENS = MOCK_ORDER_STATES.map(
  (kind) => `demo-${kind}-link`
);

const euros = (amount: number): Money => ({ amount, currency: "EUR" });

function mockOrder(kind: MockOrderKind, now: number): OrderView {
  const minutesAgo = {
    paid: 18,
    confirmed: 60 * 20,
    partial: 60 * 30,
    shipped: 60 * 52,
    delivered: 60 * 24 * 5,
    cancelled: 60 * 26,
  }[kind];

  const paid = now - minutesAgo * MINUTE_MS;
  const lines = [MOCK_PIECES[0], MOCK_PIECES[8], MOCK_PIECES[1]];

  const at = (minutesAfterPaid: number) =>
    new Date(paid + minutesAfterPaid * MINUTE_MS).toISOString();

  const first = {
    id: "mock_shipment_1",
    pieces: [lines[0].title, lines[1].title],
    carrier: "DHL",
    trackingNumber: "00340434161094042557",
    trackingUrl: null,
    sentAt: at(60 * 20),
    deliveredAt: kind === "delivered" ? at(60 * 50) : null,
  };

  const second = {
    id: "mock_shipment_2",
    pieces: [lines[2].title],
    carrier: "DHL",
    trackingNumber: "00340434161094042601",
    trackingUrl: null,
    sentAt: at(60 * 26),
    deliveredAt: kind === "delivered" ? at(60 * 60) : null,
  };

  const shipments = {
    paid: [],
    confirmed: [],
    partial: [first],
    shipped: [first, second],
    delivered: [first, second],
    cancelled: [],
  }[kind];

  const state = kind === "partial" ? "confirmed" : kind;
  const shipping = 590;
  const total = lines.reduce((sum, line) => sum + line.price, shipping);

  return {
    orderNumber: `Z-2612-${String(1040 + MOCK_ORDER_STATES.indexOf(kind))}`,
    state,
    stateLabel: {
      paid: "Paid",
      confirmed: "Confirmed",
      shipped: "Shipped",
      delivered: "Delivered",
      cancelled: "Cancelled",
    }[state],
    paidAt: at(0),
    cancellationWindowClosesAt: at(60),
    cancellable: kind === "paid",
    lines: lines.map((line) => ({
      title: line.title,
      slug: line.slug,
      price: euros(line.price),
    })),
    shipping: euros(shipping),
    total: euros(total),
    shippingAddress: ADDRESS,
    shipments,
    piecesToSend:
      lines.length - shipments.flatMap(({ pieces }) => pieces).length,
  };
}

/** Like `getOrderByLink`: `demo-<state>-link` tokens show each state. */
export function mockOrderByLink(token: string, now = Date.now()) {
  const kind = MOCK_ORDER_STATES.find((state) =>
    token.startsWith(`demo-${state}-`)
  );

  return kind === undefined ? null : mockOrder(kind, now);
}

/** Like `getAccountOrders`. */
export function mockAccountOrders(now = Date.now()): OrderView[] {
  return (["paid", "partial", "delivered"] as const).map((kind) =>
    mockOrder(kind, now)
  );
}
