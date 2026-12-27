import { env } from "cloudflare:workers";

import { systemClock } from "@/lib/clock";
import type { Clock } from "@/lib/clock";
import { normalizeEmail } from "@/lib/email";
import { hashToken, newToken } from "@/lib/tokens";
import { queueNotifications } from "@/modules/system/notifications/email.queue";
import type { Notifications } from "@/modules/system/notifications/email.queue";

import type { NewsContacts } from "./contacts.port";
import { newsContacts } from "./contacts.resend";
import { d1Subscribers } from "./subscribers.d1";
import type { SubscriberStorage } from "./subscribers.d1";

export interface SubscribersDeps {
  storage: SubscriberStorage;
  notifications: Notifications;
  /** `null` where Resend isn't set up. Confirmed Subscribers then wait until it is. */
  contacts: NewsContacts | null;
  clock: Clock;
  siteUrl: string;
}

// Each Subscriber takes up to three requests, which share Resend's limit with the email Queue
const SYNC_INTERVAL_MS = 1000;

/** Signing up for the shop's news: a request, a confirmation by email, then Resend's list. */
export function createSubscribers({
  storage,
  notifications,
  contacts,
  clock,
  siteUrl,
}: SubscribersDeps) {
  /**
   * Emails a link to confirm. It says nothing about whether the address was signed up before, and
   * asks again either way, because they may have unsubscribed since.
   */
  async function requestNews(address: string): Promise<void> {
    const email = normalizeEmail(address);
    const token = newToken();
    const tokenHash = await hashToken(token);

    if (!(await storage.request(email, tokenHash, clock.now()))) {
      return;
    }

    try {
      await notifications.send({
        kind: "news-confirmation",
        to: email,
        url: new URL(`/news/confirm/${token}`, siteUrl).href,
      });
    } catch (error) {
      await storage.forgetLink(tokenHash);

      throw error;
    }
  }

  async function confirmNews(token: string): Promise<boolean> {
    return await storage.confirm(await hashToken(token), clock.now());
  }

  /** Tells Resend about new confirmations, a few per run, and forgets the unconfirmed. */
  async function runScheduledWork(): Promise<void> {
    await storage.deleteUnconfirmed(clock.now());

    if (contacts === null) {
      return;
    }

    const claimed = await storage.claimUnsynced(clock.now());

    await Promise.all(
      claimed.map(async (subscriber, index) => {
        try {
          await scheduler.wait(index * SYNC_INTERVAL_MS);
          await contacts.subscribe(subscriber.email);
          await storage.markSynced(subscriber, clock.now());
        } catch (error) {
          console.error("Could not sync Subscriber", subscriber.id, error);
        }
      })
    );
  }

  return { requestNews, confirmNews, runScheduledWork };
}

export const getSubscribers = () =>
  createSubscribers({
    storage: d1Subscribers(env.DATABASE),
    notifications: queueNotifications(env.EMAILS),
    contacts: newsContacts(),
    clock: systemClock,
    // This site's own address in every environment, while `SHOP_URL` is always the live shop's
    siteUrl: env.BETTER_AUTH_URL,
  });
