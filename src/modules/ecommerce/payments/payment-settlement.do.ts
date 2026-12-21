import { DurableObject } from "cloudflare:workers";

import { relationId } from "@/lib/relations";
import { createCheckoutEnding } from "@/modules/ecommerce/checkout/checkout-ending.server";
import type { CheckoutEndingDeps } from "@/modules/ecommerce/checkout/checkout-ending.server";
import { findCheckout } from "@/modules/ecommerce/checkout/checkouts.server";
import { asCommerce } from "@/modules/ecommerce/commerce/commerce.access";
import { commerceDependencies } from "@/modules/ecommerce/commerce/runtime.server";
import { createOrderIntake } from "@/modules/ecommerce/orders/order-intake.server";
import type { OrderIntakeDeps } from "@/modules/ecommerce/orders/order-intake.server";
import type { Checkout } from "@/payload-types";

import type {
  PaymentOutcome,
  PaymentPort,
  SettlementEvent,
} from "./payment.port";

type Paid = Extract<SettlementEvent, { type: "paid" }>;

/** Settling a payment ends its Checkout, creates the Order, or refunds a payment nothing awaits. */
export type SettlementDeps = CheckoutEndingDeps &
  OrderIntakeDeps & { payments: Pick<PaymentPort, "refund"> };

interface Pending {
  event: SettlementEvent;
  receivedAt: Date;
  attempts: number;
  confirmation?: "needed" | "queued";
}

const PENDING = "pending";

async function refund(
  { payments }: Pick<SettlementDeps, "payments">,
  event: Paid
) {
  await payments.refund({
    paymentIntentId: event.paymentIntentId,
    idempotencyKey: `late-${event.paymentIntentId}`,
  });

  return "refunded" as const;
}

/** One writer per Checkout, including distinct Stripe events for the same payment.
 * Keep the event only until its final outcome is durable in D1.
 */
export class PaymentSettlement extends DurableObject<Env> {
  async record(event: SettlementEvent): Promise<PaymentOutcome | null> {
    return await this.ctx.blockConcurrencyWhile(async () => {
      try {
        return await this.resume(event);
      } catch (error) {
        // Keep database query parameters and shipping details out of RPC errors.
        console.error(
          "Payment settlement interrupted",
          event.id,
          error instanceof Error ? error.name : "unknown"
        );

        return null;
      }
    });
  }

  private async resume(event: SettlementEvent): Promise<PaymentOutcome> {
    const deps = await commerceDependencies();
    const pending = await this.ctx.storage.get<Pending>(PENDING);

    if (pending !== undefined) {
      const outcome = await this.finish(deps, pending);

      if (pending.event.id === event.id) {
        return outcome;
      }
    }

    const next = { event, receivedAt: deps.clock.now(), attempts: 0 };

    return await this.finish(deps, next);
  }

  override async alarm(): Promise<void> {
    const pending = await this.ctx.storage.get<Pending>(PENDING);

    if (pending !== undefined) {
      const result = await this.record(pending.event);

      if (result === null && (await this.ctx.storage.getAlarm()) === null) {
        throw new Error("Could not schedule settlement recovery");
      }
    }
  }

  private async finish(
    deps: SettlementDeps,
    pending: Pending
  ): Promise<PaymentOutcome> {
    // Schedule recovery before any external write, even if the request disappears.
    const delay = Math.min(60, 2 ** pending.attempts) * 60_000;
    pending.attempts += 1;
    await this.ctx.storage.setAlarm(Date.now() + delay);
    await this.ctx.storage.put(PENDING, pending);

    const outcome = await this.processEvent(deps, pending);
    await this.ctx.storage.delete(PENDING);
    await this.ctx.storage.deleteAlarm();

    return outcome;
  }

  private async processEvent(
    deps: SettlementDeps,
    pending: Pending
  ): Promise<PaymentOutcome> {
    const { event } = pending;
    const { payload } = deps;

    const {
      docs: [receipt],
    } = await payload.find({
      collection: "payment-events",
      where: { eventId: { equals: event.id } },
      depth: 0,
      limit: 1,
      ...asCommerce,
    });

    if (receipt?.outcome !== undefined && receipt.outcome !== null) {
      return "duplicate";
    }

    const checkout = createCheckoutEnding(deps);
    const current = await findCheckout(payload, event.checkoutId);

    // Retain the verified event until the disputed Holds are reconciled.
    if (
      event.type !== "failed" &&
      current?.releaseBlocked === true &&
      (current.state === "active" || current.state === "completed") &&
      current.stripeSessionId === event.sessionId
    ) {
      throw new Error("Checkout requires ownership reconciliation");
    }

    let outcome: PaymentOutcome;

    if (event.type === "failed") {
      await checkout.failCheckout(event.checkoutId, event.sessionId);
      outcome = "checkout-expired";
    } else if (
      current === null ||
      current.stripeSessionId !== event.sessionId
    ) {
      outcome = await refund(deps, event);
    } else {
      outcome = await this.settle(deps, pending, event, current);
    }

    if (receipt === undefined) {
      await payload.create({
        collection: "payment-events",
        data: {
          eventId: event.id,
          type: event.type,
          checkout: current?.id ?? null,
          outcome,
        },
        ...asCommerce,
      });

      return outcome;
    }

    // An incomplete claim left by the previous webhook implementation.
    await payload.update({
      collection: "payment-events",
      id: receipt.id,
      data: { outcome },
      ...asCommerce,
    });

    return outcome;
  }

  private async settle(
    deps: SettlementDeps,
    pending: Pending,
    event: Paid,
    checkout: Checkout
  ): Promise<PaymentOutcome> {
    const { payload } = deps;
    const intake = createOrderIntake(deps);

    const {
      docs: [existing],
    } = await payload.find({
      collection: "orders",
      where: { checkout: { equals: checkout.id } },
      limit: 1,
      depth: 0,
      ...asCommerce,
    });

    const linked = relationId(checkout.order);

    if (existing !== undefined) {
      if (existing.stripe?.paymentIntentId !== event.paymentIntentId) {
        return await refund(deps, event);
      }

      if (linked === existing.id && pending.confirmation === undefined) {
        return "already-recorded";
      }
    } else if (!(await createCheckoutEnding(deps).complete(checkout))) {
      return await refund(deps, event);
    }

    const order = await intake.ensureOrder(
      checkout,
      event,
      pending.receivedAt,
      existing
    );

    if (linked !== order.id) {
      // Persist intent before linking so a failed enqueue cannot look complete.
      pending.confirmation = "needed";
      await this.ctx.storage.put(PENDING, pending);
      await payload.update({
        collection: "checkouts",
        id: checkout.id,
        data: { order: order.id },
        ...asCommerce,
      });
    }

    if (pending.confirmation !== "queued") {
      await intake.sendConfirmation(order);
      pending.confirmation = "queued";
      await this.ctx.storage.put(PENDING, pending);
    }

    return "order-created";
  }
}
