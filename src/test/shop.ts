import {
  createExecutionContext,
  createScheduledController,
  waitOnExecutionContext,
} from "cloudflare:test";
import { env } from "cloudflare:workers";
import { getPayload } from "payload";
import type { BasePayload } from "payload";

import type { Clock } from "@/lib/clock";
import type { PieceState } from "@/modules/ecommerce/catalogue/piece-state";
import { COMMERCE_CONTEXT } from "@/modules/ecommerce/commerce/commerce.access";
import type {
  CountryCode,
  Commerce,
  Customer,
} from "@/modules/ecommerce/commerce/commerce.server";
import {
  getCommerce,
  overrideCommerceDeps,
} from "@/modules/ecommerce/commerce/runtime.server";
import { d1StateMoves } from "@/modules/ecommerce/commerce/state-moves.d1";
import type {
  CreateSessionInput,
  PaymentEvent,
  PaymentPort,
} from "@/modules/ecommerce/payments/payment.port";
import { OTHER_CURRENCIES } from "@/modules/ecommerce/pricing/currencies";
import type {
  Currency,
  OtherCurrency,
} from "@/modules/ecommerce/pricing/currencies";
import type { EmailMessage } from "@/modules/system/notifications/email-message";
import { queueNotifications } from "@/modules/system/notifications/email.queue";
import type { Order, Piece } from "@/payload-types";
import config from "@/payload.config";

import worker from "./worker";

export const MINUTE = 60 * 1000;
export const DAY = 24 * 60 * MINUTE;

export interface FakeClock extends Clock {
  set: (at: Date | string) => void;
  advance: (ms: number) => void;
}

export function fakeClock(start = "2027-03-01T10:00:00.000Z"): FakeClock {
  let now = new Date(start).getTime();

  return {
    now: () => new Date(now),
    set: (at) => {
      now = new Date(at).getTime();
    },
    advance: (ms) => {
      now += ms;
    },
  };
}

/** An address in this country, as the Cart's form submits it. */
export const shipTo = (country: CountryCode) => ({
  name: "Sam Sample",
  line1: "Teststraße 2",
  postalCode: "10119",
  city: "Berlin",
  country,
});

let events = 0;

/** What Stripe's webhook sends once a Checkout Session is paid. */
export function paidEvent(
  checkoutId: string,
  sessionId: string,
  overrides: Partial<Extract<PaymentEvent, { type: "paid" }>> = {}
): Extract<PaymentEvent, { type: "paid" }> {
  events += 1;

  return {
    id: `evt_${events}_${crypto.randomUUID()}`,
    type: "paid",
    checkoutId,
    sessionId,
    paymentIntentId: `pi_${sessionId}`,
    currency: "EUR",
    amountTotal: 0,
    shippingAddress: {
      name: "Alex Example",
      line1: "Torstraße 1",
      postalCode: "10119",
      city: "Berlin",
      country: "DE",
    },
    ...overrides,
  };
}

/** Stripe at the payment port: records what the shop asked of it. */
export function fakePayments() {
  const sessions: (CreateSessionInput & { id: string })[] = [];
  const expired: string[] = [];
  const paid = new Set<string>();

  const refunds: {
    paymentIntentId: string;
    amount?: number;
    idempotencyKey: string;
  }[] = [];

  // Each call answers after yielding to the event loop, like a request to Stripe would, so
  // concurrent Checkouts interleave as they do in production
  const port: PaymentPort = {
    findPayment: async (id) => {
      await scheduler.wait(0);
      const session = sessions.find((candidate) => candidate.id === id);

      return session === undefined || !paid.has(id)
        ? null
        : {
            ...paidEvent(session.checkoutId, id),
            id: `retrieved-${id}`,
            shippingAddress: null,
          };
    },
    createSession: async (input) => {
      await scheduler.wait(0);
      const id = `cs_test_${sessions.length + 1}`;
      sessions.push({ ...input, id });

      return { id, url: `https://checkout.stripe.test/${id}` };
    },
    expireSession: async (id) => {
      await scheduler.wait(0);

      if (fake.failExpiration) {
        throw new Error("Stripe expiration failed");
      }

      if (paid.has(id)) {
        return "paid";
      }

      expired.push(id);

      return "expired";
    },
    refund: async (input) => {
      await scheduler.wait(0);

      if (fake.failRefund) {
        throw new Error("Stripe refund failed");
      }

      // Stripe ignores a request repeated with the same idempotency key
      if (
        !refunds.some(
          ({ idempotencyKey }) => idempotencyKey === input.idempotencyKey
        )
      ) {
        refunds.push(input);
      }

      return { id: `re_${refunds.length}` };
    },
    parseWebhook: async () => {
      await scheduler.wait(0);

      throw new Error("Tests pass events directly");
    },
  };

  const fake = {
    port,
    sessions,
    expired,
    refunds,
    paid,
    failExpiration: false,
    failRefund: false,
  };

  return fake;
}

export interface Shop {
  commerce: Commerce;
  payload: BasePayload;
  clock: FakeClock;
  stripe: ReturnType<typeof fakePayments>;
  /** Every email the shop put on the Queue. */
  emails: EmailMessage[];
  /** Storage failures to inject, each while its flag is set. */
  faults: {
    releaseHolds: boolean;
    releasePieces: boolean;
    registerRelease: boolean;
    afterRelease: boolean;
    /** The kind of email that can't be queued. */
    email: EmailMessage["kind"] | null;
  };
  blockedHolds: Set<string>;
}

/**
 * The commerce module as the Worker builds it, with real D1, Durable Objects and Queue, and
 * only Stripe, the clock and what was queued replaced.
 */
export async function openShop(): Promise<Shop> {
  const clock = fakeClock();
  const stripe = fakePayments();
  const emails: EmailMessage[] = [];
  const queue = queueNotifications(env.EMAILS);

  const faults: Shop["faults"] = {
    releaseHolds: false,
    releasePieces: false,
    registerRelease: false,
    afterRelease: false,
    email: null,
  };

  const blockedHolds = new Set<string>();
  const moves = d1StateMoves(env.DATABASE, () => clock.now());

  overrideCommerceDeps((defaults) => ({
    ...defaults,
    clock,
    payments: stripe.port,
    async releaseCheckout(id) {
      if (faults.registerRelease) {
        throw new Error("Release registration failed");
      }

      return await defaults.releaseCheckout(id);
    },
    holds: {
      ...defaults.holds,
      async release(pieceId, checkoutId) {
        if (faults.releaseHolds || blockedHolds.has(pieceId)) {
          throw new Error("Hold release failed");
        }

        await defaults.holds.release(pieceId, checkoutId);
      },
    },
    moves: {
      ...moves,
      async releaseCheckout(id, pieceIds, to) {
        if (faults.releasePieces) {
          throw new Error("D1 write failed");
        }

        const released = await moves.releaseCheckout(id, pieceIds, to);

        if (faults.afterRelease) {
          throw new Error("D1 response interrupted");
        }

        return released;
      },
    },
    notifications: {
      async send(message) {
        if (faults.email === message.kind) {
          throw new Error("Queue failed");
        }

        emails.push(message);
        await queue.send(message);
      },
    },
  }));

  return {
    commerce: await getCommerce(),
    payload: await getPayload({ config }),
    clock,
    stripe,
    emails,
    faults,
    blockedHolds,
  };
}

/** What the Cron Trigger does every minute, at the shop's current time. */
export async function runCron(shop: Shop): Promise<void> {
  const ctx = createExecutionContext();
  await worker.scheduled(
    createScheduledController({ scheduledTime: shop.clock.now() }),
    env,
    ctx
  );
  await waitOnExecutionContext(ctx);
}

// Seeding: Staff's side of the shop, set up through Payload ---------------------------------

const asStaff = { overrideAccess: true } as const;

let counter = 0;

const unique = (prefix: string) => {
  counter += 1;

  return `${prefix}-${counter}-${crypto.randomUUID().slice(0, 8)}`;
};

export async function seedSettings(
  payload: BasePayload,
  {
    rates = { USD: 1.08, GBP: 0.86 },
  }: { rates?: Partial<Record<OtherCurrency, number>> } = {}
) {
  await payload.delete({ collection: "exchange-rates", where: {}, ...asStaff });
  await payload.delete({ collection: "shipping-zones", where: {}, ...asStaff });

  await Promise.all(
    OTHER_CURRENCIES.map(async (currency) => {
      const rate = rates[currency];

      if (rate !== undefined) {
        await payload.create({
          collection: "exchange-rates",
          data: { currency, rate },
          ...asStaff,
        });
      }
    })
  );

  const zone = async (
    name: string,
    shippingRate: number,
    countries: CountryCode[]
  ) =>
    await payload.create({
      collection: "shipping-zones",
      data:
        countries.length === 0
          ? { name, shippingRate, restOfWorld: true }
          : { name, shippingRate, countries },
      ...asStaff,
    });

  return {
    germany: await zone("Germany", 500, ["DE"]),
    eu: await zone("EU", 1200, ["FR", "NL", "AT"]),
    uk: await zone("UK", 1800, ["GB"]),
    world: await zone("Rest of world", 3500, []),
  };
}

export async function seedDrop(
  payload: BasePayload,
  { releaseAt, dropLimit }: { releaseAt: string; dropLimit?: number }
) {
  const name = unique("Drop");

  return await payload.create({
    collection: "drops",
    data: { name, slug: name.toLowerCase(), releaseAt, dropLimit },
    ...asStaff,
  });
}

// A 1×1 WebP
const PIXEL = Uint8Array.from(
  atob("UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA"),
  (char) => char.codePointAt(0)!
);

let listing:
  | Promise<{ photo: string; brand: string; category: string }>
  | undefined;

/** For the setup, which empties the database between test files. */
export function forgetListing(): void {
  listing = undefined;
}

/** One photo, Brand and Category every seeded Piece is listed with. */
async function listingDetails(payload: BasePayload) {
  listing ??= (async () => {
    const photo = await payload.create({
      collection: "images",
      data: { alt: "A Piece" },
      file: {
        data: Buffer.from(PIXEL),
        mimetype: "image/webp",
        name: `${unique("photo")}.webp`,
        size: PIXEL.byteLength,
      },
      ...asStaff,
    });

    const brand = await payload.create({
      collection: "brands",
      data: {
        name: unique("Brand"),
        slug: unique("brand"),
        description: "A Brand every seeded Piece is listed with.",
      },
      ...asStaff,
    });

    const category = await payload.create({
      collection: "categories",
      data: { name: unique("Jackets"), slug: unique("jackets") },
      ...asStaff,
    });

    return { photo: photo.id, brand: brand.id, category: category.id };
  })();

  return await listing;
}

/**
 * A listable Piece in a given state. It is created as a Draft and moved straight to its state,
 * the way Staff and the commerce module between them would get it there.
 */
export async function seedPiece(
  payload: BasePayload,
  {
    price = 8500,
    state = "available",
    drop,
  }: { price?: number; state?: PieceState; drop?: string } = {}
): Promise<Piece> {
  const { photo, brand, category } = await listingDetails(payload);

  const title = unique("Jacket");

  const piece = await payload.create({
    collection: "pieces",
    data: {
      state: "draft",
      title,
      slug: title.toLowerCase(),
      photos: [photo],
      brands: [brand],
      category,
      fit: "unisex",
      sizeLabel: "M",
      condition: "good",
      price,
      cost: 2000,
      drop,
    },
    context: { [COMMERCE_CONTEXT]: true },
    ...asStaff,
  });

  await env.DATABASE.prepare("UPDATE pieces SET state = ? WHERE id = ?")
    .bind(state, piece.id)
    .run();

  return { ...piece, state };
}

export async function pieceState(
  payload: BasePayload,
  id: string
): Promise<PieceState> {
  const piece = await payload.findByID({
    collection: "pieces",
    id,
    depth: 0,
    ...asStaff,
  });

  return piece.state;
}

/** The states of several Pieces, in order, to compare in one assertion. */
export async function pieceStates(
  payload: BasePayload,
  ids: readonly string[]
): Promise<PieceState[]> {
  return await Promise.all(
    ids.map(async (id) => await pieceState(payload, id))
  );
}

export const customer = (name = unique("customer")): Customer => ({
  email: `${name}@example.com`,
});

export async function checkoutOf(payload: BasePayload, id: string) {
  return await payload.findByID({
    collection: "checkouts",
    id,
    depth: 0,
    ...asStaff,
  });
}

export async function ordersFor(
  payload: BasePayload,
  email: string
): Promise<Order[]> {
  const { docs } = await payload.find({
    collection: "orders",
    where: { email: { equals: email } },
    depth: 0,
    pagination: false,
    ...asStaff,
  });

  return docs;
}

/** Starts a Checkout that is expected to succeed, and returns its Checkout and Stripe session. */
export async function startedCheckout(
  shop: Shop,
  who: Customer,
  pieces: string[],
  {
    currency = "EUR",
    country = "DE",
  }: { currency?: Currency; country?: CountryCode } = {}
) {
  const result = await shop.commerce.startCheckout(
    who,
    { pieces, shippingAddress: shipTo(country) },
    currency
  );

  if (result.kind !== "started") {
    throw new Error(`Checkout did not start: ${JSON.stringify(result)}`);
  }

  const session = shop.stripe.sessions.find(
    ({ checkoutId }) => checkoutId === result.checkoutId
  )!;

  return { checkoutId: result.checkoutId, session };
}

/** A Customer who has paid: their Order, Paid and inside its Cancellation Window. */
export async function paidOrder(shop: Shop, who: Customer, pieces: string[]) {
  const { checkoutId, session } = await startedCheckout(shop, who, pieces);
  await shop.commerce.recordPayment(paidEvent(checkoutId, session.id));

  const { docs } = await shop.payload.find({
    collection: "orders",
    where: { checkout: { equals: checkoutId } },
    depth: 0,
    limit: 1,
    overrideAccess: true,
  });

  return docs[0];
}
