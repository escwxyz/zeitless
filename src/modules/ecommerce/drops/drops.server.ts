import type { Clock } from "@/lib/clock";

import type { DropStorage } from "./drops.d1";

export interface DropsDeps {
  drops: DropStorage;
  clock: Clock;
  /** Sends the Drop Reminders of released Drops. */
  queueReminders: (now: Date, dropId?: string) => Promise<void>;
}

/** Releasing a Drop: all of its Pieces move from Scheduled to Available at once. */
export function createDrops({ drops, clock, queueReminders }: DropsDeps) {
  async function releaseDueDrops(now: Date, dropId?: string) {
    const released = await drops.publish(now, dropId);
    // Previous releases may still have unsent reminders.
    await queueReminders(now, dropId);

    return released;
  }

  async function releaseDrop(dropId: string) {
    const released = await releaseDueDrops(clock.now(), dropId);

    return released > 0;
  }

  return { releaseDrop, releaseDueDrops };
}
