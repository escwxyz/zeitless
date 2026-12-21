import { env } from "cloudflare:workers";
import { getPayload } from "payload";

import { systemClock } from "@/lib/clock";
import { durableObjectHolds } from "@/modules/ecommerce/checkout/holds.port";
import { d1Drops } from "@/modules/ecommerce/drops/drops.d1";
import {
  stripeClient,
  stripePayments,
} from "@/modules/ecommerce/payments/payment.stripe";
import { d1DropReminders } from "@/modules/marketing/drop-reminders/drop-reminders.d1";
import {
  cloudflareEmailSender,
  queueNotifications,
} from "@/modules/system/notifications/email.queue";
import type { EmailSender } from "@/modules/system/notifications/email.queue";
import config from "@/payload.config";

import { createCommerce } from "./commerce.server";
import type { Commerce } from "./commerce.server";
import type { CommerceDeps } from "./dependencies.type";
import { d1StateMoves } from "./state-moves.d1";

type DepsOverride = (defaults: CommerceDeps) => CommerceDeps;

let override: DepsOverride | undefined;
let dependencies: Promise<CommerceDeps> | undefined;
let commerce: Promise<Commerce> | undefined;

async function productionDeps(): Promise<CommerceDeps> {
  const payload = await getPayload({ config });

  return {
    payload,
    drops: d1Drops(env.DATABASE),
    dropReminders: d1DropReminders(env.DATABASE),
    holds: durableObjectHolds({
      pieces: env.PIECE_HOLDS,
      customers: env.CUSTOMER_CHECKOUTS,
    }),
    async releaseCheckout(id) {
      const result = await env.CHECKOUT_RELEASES.getByName(id).release();

      if (result === "interrupted" || result === "blocked") {
        throw new Error("Checkout release interrupted");
      }

      return result === "released";
    },
    async settlePayment(event) {
      const settlements = env.PAYMENT_SETTLEMENTS;

      const outcome = await settlements
        .get(settlements.idFromName(event.checkoutId))
        .record(event);

      if (outcome === null) {
        throw new Error("Payment settlement interrupted");
      }

      return outcome;
    },
    payments: stripePayments({
      client: () => stripeClient(env.STRIPE_SECRET_KEY ?? ""),
      webhookSecret: env.STRIPE_WEBHOOK_SECRET ?? "",
    }),
    notifications: queueNotifications(env.EMAILS),
    moves: d1StateMoves(env.DATABASE, () => systemClock.now()),
    clock: systemClock,
    shopUrl: env.SHOP_URL,
  };
}

export async function commerceDependencies() {
  dependencies ??= productionDeps().then((deps) =>
    override ? override(deps) : deps
  );

  return await dependencies;
}

/**
 * The commerce module, wired to Payload, the Durable Objects, Stripe and the email Queue. The
 * Durable Objects' alarms, the Cron and Queue handlers and the storefront all reach it here.
 */
export async function getCommerce(): Promise<Commerce> {
  commerce ??= commerceDependencies().then(createCommerce);

  return await commerce;
}

/**
 * Replaces some of the commerce module's ports, for tests: Stripe, the clock and the email
 * queue. Everything that reaches the module through `getCommerce` sees the replacement.
 */
export function overrideCommerceDeps(next: DepsOverride | undefined): void {
  override = next;
  dependencies = undefined;
  commerce = undefined;
}

/** What the Queue consumer delivers through: Cloudflare Email Service, from the shop's address. */
export function emailSender(): EmailSender {
  return cloudflareEmailSender(env.EMAIL, env.EMAIL_FROM);
}
