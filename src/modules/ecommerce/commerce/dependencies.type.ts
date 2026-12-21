import type { BasePayload } from "payload";

import type { Clock } from "@/lib/clock";
import type { Holds } from "@/modules/ecommerce/checkout/holds.port";
import type { DropStorage } from "@/modules/ecommerce/drops/drops.d1";
import type {
  SettlementEvent,
  PaymentOutcome,
  PaymentPort,
} from "@/modules/ecommerce/payments/payment.port";
import type { DropReminderStorage } from "@/modules/marketing/drop-reminders/drop-reminders.d1";
import type { Notifications } from "@/modules/system/notifications/email.queue";

import type { StateMoves } from "./state-moves.d1";

/**
 * Every port the production runtime wires. Each domain module declares the narrower slice it
 * uses (`CheckoutDeps`, `OrderLifecycleDeps`, `DropsDeps`, `SettlementDeps`, ...), and this
 * satisfies all of them.
 */
export interface CommerceDeps {
  payload: BasePayload;
  holds: Holds;
  releaseCheckout: (id: string) => Promise<boolean>;
  drops: DropStorage;
  dropReminders: DropReminderStorage;
  payments: PaymentPort;
  settlePayment: (event: SettlementEvent) => Promise<PaymentOutcome>;
  notifications: Notifications;
  moves: StateMoves;
  clock: Clock;
  /** The storefront's origin, for links in emails and Stripe's return URLs. */
  shopUrl: string;
}
