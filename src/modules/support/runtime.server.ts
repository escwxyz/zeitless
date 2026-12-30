import { env } from "cloudflare:workers";

import { systemClock } from "@/lib/clock";
import type { Clock } from "@/lib/clock";
import { queueNotifications } from "@/modules/system/notifications/email.queue";
import type { Notifications } from "@/modules/system/notifications/email.queue";

export interface SupportDeps {
  clock: Clock;
  notifications: Notifications;
}

let overrides: Partial<SupportDeps> = {};

export const supportDeps = (): SupportDeps => ({
  clock: systemClock,
  notifications: queueNotifications(env.EMAILS),
  ...overrides,
});

/** For tests, which move time and read the emails. */
export function overrideSupportDeps(deps: Partial<SupportDeps>): void {
  overrides = deps;
}
