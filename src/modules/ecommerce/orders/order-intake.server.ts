import type { BasePayload } from "payload";

import { MINUTE_MS } from "@/lib/clock";
import { relationId } from "@/lib/relations";
import { base64Url, hashToken } from "@/lib/tokens";
import { asCommerce } from "@/modules/ecommerce/commerce/commerce.access";
import type {
  PaymentEvent,
  ShippingAddress,
} from "@/modules/ecommerce/payments/payment.port";
import { isCountryCode } from "@/modules/ecommerce/shipping/countries";
import { dutiesOnDelivery } from "@/modules/ecommerce/shipping/shipping-zones.server";
import { storedAddress } from "@/modules/ecommerce/shipping/stored-address";
import type { Notifications } from "@/modules/system/notifications/email.queue";
import type { Checkout, Order } from "@/payload-types";

import { orderSummary } from "./order-summary.server";

export const CANCELLATION_WINDOW_MINUTES = 60;

function orderNumber(at: Date): string {
  const date = at.toISOString().slice(2, 10).replaceAll("-", "");
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  const random = [...crypto.getRandomValues(new Uint8Array(5))]
    .map((byte) => alphabet[byte % alphabet.length])
    .join("");

  return `Z${date}-${random}`;
}

// Retries need the same private link even after losing the response from the Queue.
// Only its hash is stored with the Order.
async function privateToken(
  secret: string,
  checkoutId: string,
  paymentIntentId: string
) {
  const encoder = new TextEncoder();

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const input = JSON.stringify(["order-link-v1", checkoutId, paymentIntentId]);

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(input)
  );

  return base64Url(new Uint8Array(signature));
}

function orderLines(checkout: Checkout) {
  return checkout.lines.map(({ piece, amount, baseAmount }) => ({
    piece: relationId(piece)!,
    amount,
    baseAmount,
  }));
}

const present = (value: string | null | undefined): value is string =>
  value !== null && value !== undefined && value !== "";

const orUnknown = (value: string | null | undefined) =>
  present(value) ? value : "Unknown";

/** The Checkout's own address, or the one Stripe collected for a Checkout without it. */
function orderAddress(
  { country, shippingAddress }: Checkout,
  collected: ShippingAddress | null
): Order["shippingAddress"] {
  const own = present(shippingAddress?.line1) ? shippingAddress : undefined;
  const address = own ?? collected;

  return {
    name: orUnknown(address?.name),
    line1: orUnknown(address?.line1),
    line2: address?.line2,
    postalCode: address?.postalCode,
    city: orUnknown(address?.city),
    region: address?.region,
    country:
      own === undefined &&
      collected !== null &&
      isCountryCode(collected.country)
        ? collected.country
        : country,
  };
}

export interface OrderIntakeDeps {
  payload: BasePayload;
  notifications: Notifications;
  /** The storefront's origin, for the private link in the confirmation email. */
  shopUrl: string;
}

/** Turns a paid Checkout into an Order and tells the Customer. */
export function createOrderIntake({
  payload,
  notifications,
  shopUrl,
}: OrderIntakeDeps) {
  async function ensureOrder(
    checkout: Checkout,
    event: Extract<PaymentEvent, { type: "paid" }>,
    paidAt: Date,
    existing?: Order
  ): Promise<Order> {
    if (existing !== undefined) {
      // D1 can retain the Order row when a later insert of its lines fails.
      if (existing.lines.length === checkout.lines.length) {
        return existing;
      }

      return await payload.update({
        collection: "orders",
        id: existing.id,
        data: { lines: orderLines(checkout) },
        ...asCommerce,
      });
    }

    const linkToken = await privateToken(
      payload.secret,
      checkout.id,
      event.paymentIntentId
    );

    return await payload.create({
      collection: "orders",
      data: {
        orderNumber: orderNumber(paidAt),
        state: "paid",
        paidAt: paidAt.toISOString(),
        cancellationWindowClosesAt: new Date(
          paidAt.getTime() + CANCELLATION_WINDOW_MINUTES * MINUTE_MS
        ).toISOString(),
        email: checkout.email ?? "",
        account: relationId(checkout.account) ?? null,
        checkout: checkout.id,
        currency: checkout.currency,
        exchangeRate: checkout.exchangeRate,
        lines: orderLines(checkout),
        shippingZone: relationId(checkout.shippingZone)!,
        shippingAmount: checkout.shippingAmount,
        total: checkout.total,
        shippingAddress: orderAddress(checkout, event.shippingAddress),
        invoiceAddress: storedAddress(checkout.invoiceAddress) ?? undefined,
        stripe: {
          checkoutSessionId: event.sessionId,
          paymentIntentId: event.paymentIntentId,
        },
        linkTokenHash: await hashToken(linkToken),
      },
      ...asCommerce,
    });
  }

  async function sendConfirmation(order: Order): Promise<void> {
    const checkoutId = relationId(order.checkout);
    const paymentIntentId = order.stripe?.paymentIntentId;

    if (
      checkoutId === undefined ||
      paymentIntentId === null ||
      paymentIntentId === undefined ||
      paymentIntentId === ""
    ) {
      throw new Error(
        "Cannot confirm an Order without a Checkout and payment intent."
      );
    }

    const linkToken = await privateToken(
      payload.secret,
      checkoutId,
      paymentIntentId
    );

    const linkTokenHash = await hashToken(linkToken);

    // Interrupted Orders created with a random token need a usable link on retry.
    if (order.linkTokenHash !== linkTokenHash) {
      await payload.update({
        collection: "orders",
        id: order.id,
        data: { linkTokenHash },
        ...asCommerce,
      });
    }

    await notifications.send({
      kind: "order-confirmation",
      to: order.email,
      order: {
        ...(await orderSummary(payload, order)),
        link: `${shopUrl}/orders/${linkToken}`,
      },
      cancellationWindowClosesAt: order.cancellationWindowClosesAt,
      dutiesOnDelivery: dutiesOnDelivery(order.shippingAddress.country),
    });
  }

  return { ensureOrder, sendConfirmation };
}
