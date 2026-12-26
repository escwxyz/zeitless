import type { Currency } from "@/modules/ecommerce/pricing/currencies";

export type SettlementEvent = Exclude<PaymentEvent, { type: "ignored" }>;

export type PaymentOutcome =
  | "ignored"
  | "duplicate"
  | "order-created"
  | "already-recorded"
  | "refunded"
  | "checkout-expired";

export interface SessionLine {
  name: string;
  /** In minor units of the session's currency. */
  amount: number;
}

export interface CreateSessionInput {
  checkoutId: string;
  email: string;
  currency: Currency;
  lines: readonly SessionLine[];
  shipping: { name: string; amount: number; address: ShippingAddress };
  /** Shown on Stripe's page beside the pay button, for duties outside the EU. */
  shippingNote?: string;
  expiresAt: Date;
  successUrl: string;
  cancelUrl: string;
}

export interface ShippingAddress {
  name: string;
  line1: string;
  line2?: string;
  postalCode?: string;
  city: string;
  region?: string;
  country: string;
}

export interface PaidEvent {
  id: string;
  type: "paid";
  checkoutId: string;
  sessionId: string;
  paymentIntentId: string;
  currency: string;
  amountTotal: number;
  /** Only on sessions from before the Checkout itself recorded the address. */
  shippingAddress: ShippingAddress | null;
}

/** A Stripe event, reduced to what the commerce module acts on. */
export type PaymentEvent =
  | PaidEvent
  | {
      id: string;
      type: "failed";
      checkoutId: string;
      sessionId: string;
    }
  | { id: string; type: "ignored"; stripeType: string };

/** The narrow interface the shop uses over Stripe. */
export interface PaymentPort {
  /** A Checkout Session charging exactly these amounts in this currency. */
  createSession: (
    input: CreateSessionInput
  ) => Promise<{ id: string; url: string }>;
  /** Only an expired session is safe to release. Paid and pending sessions await a webhook. */
  expireSession: (sessionId: string) => Promise<"expired" | "paid" | "pending">;
  /** The session's payment, asked of Stripe directly. `null` while it isn't paid. */
  findPayment: (sessionId: string) => Promise<PaidEvent | null>;
  /** Refunds a payment, in full when `amount` is left out. Safe to repeat with the same key. */
  refund: (input: {
    paymentIntentId: string;
    amount?: number;
    idempotencyKey: string;
  }) => Promise<{ id: string }>;
  /** Verifies a webhook's signature and parses it. Throws when the signature is wrong. */
  parseWebhook: (
    body: string,
    signature: string | null
  ) => Promise<PaymentEvent>;
}
