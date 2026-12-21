import type { BasePayload } from "payload";

import type { Clock } from "@/lib/clock";
import { normalizeEmail } from "@/lib/email";
import { CommerceError } from "@/modules/ecommerce/commerce/commerce-error";
import { asCommerce } from "@/modules/ecommerce/commerce/commerce.access";
import type { Notifications } from "@/modules/system/notifications/email.queue";

import type { DropReminderStorage } from "./drop-reminders.d1";

export interface DropRemindersDeps {
  payload: BasePayload;
  dropReminders: DropReminderStorage;
  notifications: Notifications;
  clock: Clock;
  /** The storefront's origin, for the link in each Drop Reminder. */
  shopUrl: string;
}

/** Opt-ins to hear about a Drop, and the emails sent once it is released. */
export function createDropReminders({
  payload,
  dropReminders,
  notifications,
  clock,
  shopUrl,
}: DropRemindersDeps) {
  /** Queues the unsent reminders of released Drops, a bounded batch per run. */
  async function queueReminders(now: Date, dropId?: string) {
    const reminders = await dropReminders.claim(now, dropId);
    await Promise.all(
      reminders.map(async (reminder) => {
        try {
          await notifications.send({
            kind: "drop-reminder",
            to: reminder.email,
            dropName: reminder.name,
            dropUrl: `${shopUrl}/drops/${reminder.slug}`,
          });
        } catch (error) {
          console.error(
            "Could not queue Drop Reminder",
            reminder.id,
            error instanceof Error ? error.name : "unknown"
          );
          await dropReminders.finish(reminder.id, now, clock.now(), false);

          return;
        }

        await dropReminders.finish(reminder.id, now, clock.now(), true);
      })
    );
  }

  /** An explicit opt-in to be emailed when a Drop is released. */
  async function subscribeToDrop(email: string, dropId: string): Promise<void> {
    const drop = await payload.findByID({
      collection: "drops",
      id: dropId,
      depth: 0,
      disableErrors: true,
      ...asCommerce,
    });

    if (
      drop === null ||
      (drop.releasedAt !== null && drop.releasedAt !== undefined)
    ) {
      throw new CommerceError(
        "drop-released",
        "This Drop has already been released."
      );
    }

    const address = normalizeEmail(email);

    const { totalDocs } = await payload.count({
      collection: "drop-reminders",
      where: {
        and: [{ email: { equals: address } }, { drop: { equals: dropId } }],
      },
      ...asCommerce,
    });

    if (totalDocs === 0) {
      await payload.create({
        collection: "drop-reminders",
        data: {
          email: address,
          drop: dropId,
          consentedAt: clock.now().toISOString(),
        },
        ...asCommerce,
      });
    }
  }

  return { queueReminders, subscribeToDrop };
}
