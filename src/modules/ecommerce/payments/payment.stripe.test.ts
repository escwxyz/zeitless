import { describe, expect, it } from "vite-plus/test";

import type { CreateSessionInput } from "./payment.port";
import { stripeClient, stripePayments } from "./payment.stripe";

const webhookSecret = "whsec_test";
const now = new Date("2027-03-01T10:00:00Z");

interface StripeRequest {
  url: string;
  body: URLSearchParams;
  idempotencyKey: string | null;
}

/** Plays Stripe's API: records each request and answers with `reply`. */
function fakeStripe(
  reply: (request: StripeRequest) => { status: number; json: object }
) {
  const requests: StripeRequest[] = [];

  const fetchFn: typeof fetch = async (input, init) => {
    const request = new Request(input, init);

    const recorded = {
      url: request.url,
      body: new URLSearchParams(await request.text()),
      idempotencyKey: request.headers.get("idempotency-key"),
    };

    requests.push(recorded);
    const { status, json } = reply(recorded);

    return Response.json(json, { status });
  };

  const stripe = stripeClient("sk_test_fake", fetchFn);

  return {
    stripe,
    requests,
    payments: stripePayments({
      client: () => stripe,
      webhookSecret,
      now: () => now,
    }),
  };
}

const input: CreateSessionInput = {
  checkoutId: "checkout-1",
  email: "jo@example.com",
  currency: "USD",
  lines: [{ name: "Gore-Tex Shell", amount: 9200 }],
  shipping: {
    name: "Rest of world",
    amount: 3800,
    address: {
      name: "Jo",
      line1: "1 Main St",
      postalCode: "02110",
      city: "Boston",
      region: "MA",
      country: "US",
    },
  },
  shippingNote: "Import duties and taxes are paid on delivery.",
  expiresAt: new Date("2027-03-01T10:31:00Z"),
  successUrl: "https://zeitless.com/checkout/complete",
  cancelUrl: "https://zeitless.com/checkout/cancelled",
};

const session = {
  object: "checkout.session",
  id: "cs_1",
  metadata: { checkoutId: "checkout-1" },
  payment_intent: "pi_1",
  currency: "usd",
  amount_total: 13_000,
  collected_information: {
    shipping_details: {
      name: "Jo",
      address: {
        line1: "1 Main St",
        line2: null,
        city: "Boston",
        postal_code: "02110",
        state: "MA",
        country: "US",
      },
    },
  },
};

/** A webhook as Stripe sends it, signed with the shop's secret at `signedAt`. */
async function webhook(
  stripe: ReturnType<typeof stripeClient>,
  event: { id: string; type: string; object: object },
  signedAt = now
) {
  const body = JSON.stringify({
    id: event.id,
    object: "event",
    type: event.type,
    data: { object: event.object },
  });

  const signature = await stripe.webhooks.generateTestHeaderStringAsync({
    payload: body,
    secret: webhookSecret,
    timestamp: Math.floor(signedAt.getTime() / 1000),
  });

  return { body, signature };
}

describe("the Stripe adapter", () => {
  describe("sessions and refunds", () => {
    it("creates a session charging exactly the Checkout's amounts, once per Checkout", async () => {
      const { payments, requests } = fakeStripe(() => ({
        status: 200,
        json: { object: "checkout.session", id: "cs_1", url: "https://pay" },
      }));

      await expect(payments.createSession(input)).resolves.toStrictEqual({
        id: "cs_1",
        url: "https://pay",
      });

      const [request] = requests;

      expect(request?.url).toBe("https://api.stripe.com/v1/checkout/sessions");
      expect(request?.idempotencyKey).toBe("checkout-checkout-1");
      expect(Object.fromEntries(request?.body ?? [])).toMatchObject({
        "line_items[0][price_data][currency]": "usd",
        "line_items[0][price_data][unit_amount]": "9200",
        "payment_intent_data[shipping][name]": "Jo",
        "payment_intent_data[shipping][address][line1]": "1 Main St",
        "payment_intent_data[shipping][address][country]": "US",
        "shipping_options[0][shipping_rate_data][fixed_amount][amount]": "3800",
        expires_at: String(Math.floor(input.expiresAt.getTime() / 1000)),
      });
    });

    it("refunds part of a payment with the caller's idempotency key", async () => {
      const { payments, requests } = fakeStripe(() => ({
        status: 200,
        json: { object: "refund", id: "re_1" },
      }));

      await payments.refund({
        paymentIntentId: "pi_1",
        amount: 8500,
        idempotencyKey: "withdrawal-1",
      });

      expect(requests[0]?.idempotencyKey).toBe("withdrawal-1");
      expect(Object.fromEntries(requests[0]?.body ?? [])).toStrictEqual({
        payment_intent: "pi_1",
        amount: "8500",
      });
    });

    it("confirms successful expiration", async () => {
      const { payments } = fakeStripe(() => ({
        status: 200,
        json: { ...session, status: "expired", payment_status: "unpaid" },
      }));

      await expect(payments.expireSession("cs_1")).resolves.toBe("expired");
    });

    it.each([
      ["expired", "unpaid", "expired"],
      ["complete", "paid", "paid"],
      ["complete", "unpaid", "pending"],
      ["open", "unpaid", "pending"],
    ])(
      "checks %s / %s after Stripe rejects expiration",
      async (status, paymentStatus, outcome) => {
        const { payments, requests } = fakeStripe(({ url }) =>
          url.endsWith("/expire")
            ? {
                status: 400,
                json: {
                  error: {
                    type: "invalid_request_error",
                    message: "Only open sessions can be expired.",
                  },
                },
              }
            : {
                status: 200,
                json: { ...session, status, payment_status: paymentStatus },
              }
        );

        await expect(payments.expireSession("cs_1")).resolves.toBe(outcome);
        expect(requests.map(({ url }) => url)).toStrictEqual([
          "https://api.stripe.com/v1/checkout/sessions/cs_1/expire",
          "https://api.stripe.com/v1/checkout/sessions/cs_1",
        ]);
      }
    );

    it("finds the payment of a paid session only", async () => {
      const paid = fakeStripe(() => ({
        status: 200,
        json: { ...session, payment_status: "paid" },
      }));

      const unpaid = fakeStripe(() => ({
        status: 200,
        json: { ...session, payment_status: "unpaid" },
      }));

      await expect(paid.payments.findPayment("cs_1")).resolves.toMatchObject({
        id: "retrieved-cs_1",
        type: "paid",
        checkoutId: "checkout-1",
        paymentIntentId: "pi_1",
      });
      await expect(unpaid.payments.findPayment("cs_1")).resolves.toBeNull();
    });

    it("propagates expiration failures", async () => {
      const unauthorised = fakeStripe(() => ({
        status: 401,
        json: {
          error: { type: "authentication_error", message: "Invalid API Key" },
        },
      }));

      await expect(unauthorised.payments.expireSession("cs_1")).rejects.toThrow(
        /Invalid API Key/u
      );
    });
  });

  describe("webhooks", () => {
    it("turns a paid session into a payment for its Checkout", async () => {
      const { stripe, payments } = fakeStripe(() => ({
        status: 500,
        json: {},
      }));

      const { body, signature } = await webhook(stripe, {
        id: "evt_1",
        type: "checkout.session.completed",
        object: { ...session, payment_status: "paid" },
      });

      await expect(
        payments.parseWebhook(body, signature)
      ).resolves.toStrictEqual({
        id: "evt_1",
        type: "paid",
        checkoutId: "checkout-1",
        sessionId: "cs_1",
        paymentIntentId: "pi_1",
        currency: "USD",
        amountTotal: 13_000,
        shippingAddress: {
          name: "Jo",
          line1: "1 Main St",
          line2: undefined,
          postalCode: "02110",
          city: "Boston",
          region: "MA",
          country: "US",
        },
      });
    });

    it("waits for a delayed payment method, and fails an expired session", async () => {
      const { stripe, payments } = fakeStripe(() => ({
        status: 500,
        json: {},
      }));

      const events = await Promise.all(
        [
          { type: "checkout.session.completed", payment_status: "unpaid" },
          {
            type: "checkout.session.async_payment_succeeded",
            payment_status: "paid",
          },
          { type: "checkout.session.expired", payment_status: "unpaid" },
        ].map(async ({ type, payment_status }, index) => {
          const { body, signature } = await webhook(stripe, {
            id: `evt_${index}`,
            type,
            object: { ...session, payment_status },
          });

          return await payments.parseWebhook(body, signature);
        })
      );

      expect(events.map(({ type }) => type)).toStrictEqual([
        "ignored",
        "paid",
        "failed",
      ]);
    });

    it("refuses a changed body, another secret, an old signature and none", async () => {
      const { stripe, payments } = fakeStripe(() => ({
        status: 500,
        json: {},
      }));

      const event = {
        id: "evt_1",
        type: "checkout.session.expired",
        object: session,
      };

      const { body, signature } = await webhook(stripe, event);

      const old = await webhook(
        stripe,
        event,
        new Date(now.getTime() - 10 * 60 * 1000)
      );

      const forged = await stripe.webhooks.generateTestHeaderStringAsync({
        payload: body,
        secret: "whsec_other",
        timestamp: Math.floor(now.getTime() / 1000),
      });

      await expect(
        payments.parseWebhook(body.replace("evt_1", "evt_2"), signature)
      ).rejects.toThrow(/signature/iu);
      await expect(payments.parseWebhook(body, forged)).rejects.toThrow(
        /signature/iu
      );
      await expect(
        payments.parseWebhook(old.body, old.signature)
      ).rejects.toThrow(/tolerance/iu);
      await expect(payments.parseWebhook(body, null)).rejects.toThrow(
        /missing/iu
      );
    });
  });
});
