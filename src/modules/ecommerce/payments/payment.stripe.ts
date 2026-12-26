import { Stripe } from "stripe";
import { z } from "zod";

import type {
  CreateSessionInput,
  PaidEvent,
  PaymentEvent,
  PaymentPort,
  ShippingAddress,
} from "./payment.port";

/** A Checkout Session that charges exactly the Checkout's amounts, shipping to its address. */
export function sessionParams(
  input: CreateSessionInput
): Stripe.Checkout.SessionCreateParams {
  const currency = input.currency.toLowerCase();
  const { address } = input.shipping;

  const params: Stripe.Checkout.SessionCreateParams = {
    mode: "payment",
    customer_email: input.email,
    client_reference_id: input.checkoutId,
    metadata: { checkoutId: input.checkoutId },
    payment_intent_data: {
      metadata: { checkoutId: input.checkoutId },
      shipping: {
        name: address.name,
        address: {
          line1: address.line1,
          line2: address.line2,
          postal_code: address.postalCode,
          city: address.city,
          state: address.region,
          country: address.country,
        },
      },
    },
    expires_at: Math.floor(input.expiresAt.getTime() / 1000),
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    line_items: input.lines.map((line) => ({
      quantity: 1,
      price_data: {
        currency,
        unit_amount: line.amount,
        product_data: { name: line.name },
      },
    })),
    shipping_options: [
      {
        shipping_rate_data: {
          type: "fixed_amount",
          display_name: input.shipping.name,
          fixed_amount: { amount: input.shipping.amount, currency },
        },
      },
    ],
  };

  if (input.shippingNote !== undefined) {
    params.custom_text = { submit: { message: input.shippingNote } };
  }

  return params;
}

const present = (value: string | null | undefined): value is string =>
  value !== null && value !== undefined && value !== "";

function shippingAddress(
  session: Stripe.Checkout.Session
): ShippingAddress | null {
  const details = session.collected_information?.shipping_details;
  const address = details?.address;

  if (
    details === undefined ||
    details === null ||
    !present(address?.line1) ||
    !present(address.city) ||
    !present(address.country)
  ) {
    return null;
  }

  return {
    name: details.name,
    line1: address.line1,
    line2: address.line2 ?? undefined,
    postalCode: address.postal_code ?? undefined,
    city: address.city,
    region: address.state ?? undefined,
    country: address.country,
  };
}

const sessionCheckout = (session: Stripe.Checkout.Session) =>
  session.metadata?.checkoutId ?? session.client_reference_id;

// A webhook's session carries the PaymentIntent's ID; an expanded one carries the object
const paymentIntentRef = z
  .union([z.string(), z.object({ id: z.string() }).transform(({ id }) => id)])
  .nullable();

const paymentIntentId = ({ payment_intent }: Stripe.Checkout.Session) =>
  paymentIntentRef.parse(payment_intent) ?? "";

/** The payment a session carries, or `null` when it isn't a paid Checkout of the shop's. */
function sessionPayment(
  id: string,
  session: Stripe.Checkout.Session
): PaidEvent | null {
  const checkoutId = sessionCheckout(session);

  if (!present(checkoutId) || session.payment_status !== "paid") {
    return null;
  }

  return {
    id,
    type: "paid",
    checkoutId,
    sessionId: session.id,
    paymentIntentId: paymentIntentId(session),
    currency: (session.currency ?? "").toUpperCase(),
    amountTotal: session.amount_total ?? 0,
    shippingAddress: shippingAddress(session),
  };
}

// What Stripe answers when asked to expire a session that is already complete or expired
const invalidRequest = z.object({
  type: z.literal("StripeInvalidRequestError"),
});

/** Turns a verified Stripe event into the shop's own terms. */
export function toPaymentEvent(event: Stripe.Event): PaymentEvent {
  const ignored: PaymentEvent = {
    id: event.id,
    type: "ignored",
    stripeType: event.type,
  };

  // A delayed payment method completes the session unpaid, and succeeds or fails later
  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  ) {
    return sessionPayment(event.id, event.data.object) ?? ignored;
  }

  if (
    event.type === "checkout.session.expired" ||
    event.type === "checkout.session.async_payment_failed"
  ) {
    const session = event.data.object;
    const checkoutId = sessionCheckout(session);

    return present(checkoutId)
      ? { id: event.id, type: "failed", checkoutId, sessionId: session.id }
      : ignored;
  }

  return ignored;
}

/**
 * The shop's Stripe client, on Workers' fetch, at the API version this SDK is typed for. Tests
 * hand it a `fetchFn` that plays Stripe.
 */
export function stripeClient(
  secretKey: string,
  fetchFn?: typeof fetch
): Stripe {
  return new Stripe(secretKey, {
    apiVersion: Stripe.API_VERSION,
    httpClient: Stripe.createFetchHttpClient(fetchFn),
    appInfo: { name: "Zeitless" },
  });
}

/**
 * The payment port over Stripe. The client is made on first use, so the shop starts without
 * Stripe keys (as in tests, which replace this port) and fails only when it tries to charge.
 */
export function stripePayments({
  client,
  webhookSecret,
  now = () => new Date(),
}: {
  client: () => Stripe;
  webhookSecret: string;
  now?: () => Date;
}): PaymentPort {
  const cryptoProvider = Stripe.createSubtleCryptoProvider();
  let made: Stripe | undefined;

  const stripe = () => {
    made ??= client();

    return made;
  };

  return {
    async createSession(input) {
      const session = await stripe().checkout.sessions.create(
        sessionParams(input),
        { idempotencyKey: `checkout-${input.checkoutId}` }
      );

      if (!present(session.url)) {
        throw new Error(`Stripe gave session ${session.id} no URL to pay on.`);
      }

      return { id: session.id, url: session.url };
    },

    async expireSession(sessionId) {
      const { sessions } = stripe().checkout;
      let session: Stripe.Checkout.Session;

      try {
        session = await sessions.expire(sessionId);
      } catch (error) {
        if (!invalidRequest.safeParse(error).success) {
          throw error;
        }

        // Expiration can lose a race to payment or to a previous expiration.
        session = await sessions.retrieve(sessionId);
      }

      if (session.payment_status === "paid") {
        return "paid";
      }

      return session.status === "expired" ? "expired" : "pending";
    },

    async findPayment(sessionId) {
      const session = await stripe().checkout.sessions.retrieve(sessionId);

      // Always the same ID, so asking again counts as one event
      return sessionPayment(`retrieved-${session.id}`, session);
    },

    async refund({ paymentIntentId: paymentIntent, amount, idempotencyKey }) {
      const refund = await stripe().refunds.create(
        { payment_intent: paymentIntent, amount },
        { idempotencyKey }
      );

      return { id: refund.id };
    },

    async parseWebhook(body, signature) {
      if (signature === null) {
        throw new Error("The Stripe signature is missing.");
      }

      // Throws when the signature is wrong or too old, judged by the shop's clock
      const event = await stripe().webhooks.constructEventAsync(
        body,
        signature,
        webhookSecret,
        undefined,
        cryptoProvider,
        now().getTime()
      );

      return toPaymentEvent(event);
    },
  };
}
