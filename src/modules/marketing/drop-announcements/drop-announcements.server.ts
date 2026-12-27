import { env } from "cloudflare:workers";
import type { BasePayload } from "payload";

import { systemClock } from "@/lib/clock";
import type { Clock } from "@/lib/clock";
import { shopPayload } from "@/lib/payload.server";
import { CommerceError } from "@/modules/ecommerce/commerce/commerce-error";

import {
  renderAnnouncement,
  UNSUBSCRIBE_PLACEHOLDER,
} from "./announcement-email.server";
import { announcementStatus } from "./announcement-status";
import type { Broadcasts } from "./broadcasts.port";
import { newsBroadcasts } from "./broadcasts.resend";
import { d1DropAnnouncements } from "./drop-announcements.d1";
import type {
  AnnouncedDrop,
  AnnouncementStorage,
} from "./drop-announcements.d1";

export interface DropAnnouncementsDeps {
  payload: BasePayload;
  storage: AnnouncementStorage;
  /** `null` where Resend isn't set up. */
  broadcasts: Broadcasts | null;
  clock: Clock;
  siteUrl: string;
}

const UNKNOWN_MESSAGE =
  "We can't tell whether it was sent. Check Broadcasts in Resend before trying again.";

/** Telling every Subscriber about a Drop before its release, once, when Staff decide to. */
export function createDropAnnouncements({
  payload,
  storage,
  broadcasts,
  clock,
  siteUrl,
}: DropAnnouncementsDeps) {
  async function findDrop(dropId: string) {
    const drop = await storage.findDrop(dropId);

    if (drop === null) {
      throw new CommerceError("drop-unknown", "This Drop doesn't exist.");
    }

    return drop;
  }

  function requireBroadcasts(): Broadcasts {
    if (broadcasts === null) {
      throw new CommerceError(
        "news-not-set-up",
        "Resend isn't set up here, so nothing can be sent to Subscribers."
      );
    }

    return broadcasts;
  }

  /** Where a Drop's announcement stands, for Staff. */
  async function readAnnouncement(dropId: string) {
    const [drop, record] = await Promise.all([
      findDrop(dropId),
      storage.find(dropId),
    ]);

    return {
      status: announcementStatus(record, drop, clock.now()),
      releaseAt: drop.releaseAt,
      sendAt: record?.sendAt ?? null,
      sentAt: record?.claimedAt ?? null,
    };
  }

  const render = async (drop: AnnouncedDrop) =>
    await renderAnnouncement(payload, drop, {
      siteUrl,
      unsubscribeUrl: UNSUBSCRIBE_PLACEHOLDER,
    });

  const previewAnnouncement = async (dropId: string) =>
    await render(await findDrop(dropId));

  /**
   * The email to send, or `null` when the Drop was released or its release time moved while it was
   * rendered. Checked last, against the release time the email shows.
   */
  async function approvedEmail(dropId: string) {
    const drop = await findDrop(dropId);
    const email = await render(drop);

    return (await storage.isApproved(dropId, drop.releaseAt, clock.now()))
      ? email
      : null;
  }

  /** Sends the email to one member of Staff. Its unsubscribe link only leads to the shop. */
  async function sendTest(dropId: string, to: string): Promise<void> {
    const { subject, html, text } = await renderAnnouncement(
      payload,
      await findDrop(dropId),
      { siteUrl, unsubscribeUrl: siteUrl }
    );

    try {
      await payload.sendEmail({ to, subject: `[Test] ${subject}`, html, text });
    } catch (error) {
      console.error("Could not send test announcement", dropId, error);

      throw new CommerceError(
        "test-unsent",
        "The test couldn't be sent. Try again in a moment."
      );
    }
  }

  /** Sends one this caller has claimed. */
  async function deliver(dropId: string, via: Broadcasts) {
    let email: Awaited<ReturnType<typeof approvedEmail>> = null;

    try {
      email = await approvedEmail(dropId);
    } catch (error) {
      console.error("Could not render announcement", dropId, error);
    }

    if (email === null) {
      await storage.release(dropId);

      return "unsent";
    }

    const outcome = await via.send({ name: email.subject, ...email });

    if (outcome.result === "sent") {
      await storage.markSent(dropId, outcome.id);
    } else if (outcome.result === "unsent") {
      await storage.release(dropId);
    }

    return outcome.result;
  }

  async function scheduleAnnouncement(
    dropId: string,
    sendAt: Date
  ): Promise<void> {
    requireBroadcasts();
    await findDrop(dropId);
    const now = clock.now();

    if (sendAt.getTime() <= now.getTime()) {
      throw new CommerceError(
        "announcement-in-past",
        "Pick a time in the future."
      );
    }

    if (!(await storage.schedule(dropId, sendAt, now))) {
      throw new CommerceError(
        "announcement-closed",
        "An announcement is sent once, and before the Drop is released."
      );
    }
  }

  async function sendAnnouncement(dropId: string): Promise<void> {
    const via = requireBroadcasts();
    await findDrop(dropId);
    const now = clock.now();
    await storage.schedule(dropId, now, now);
    const [claimed] = await storage.claim(now, dropId);

    if (claimed === undefined) {
      throw new CommerceError(
        "announcement-closed",
        "An announcement is sent once, and before the Drop is released."
      );
    }

    const result = await deliver(dropId, via);

    if (result === "unsent") {
      // Otherwise the next scheduled run would send it after Staff were told it failed
      await storage.cancel(dropId, now);

      throw new CommerceError(
        "announcement-unsent",
        "It wasn't sent. Check the Drop's release time and try again."
      );
    }

    if (result === "unknown") {
      throw new CommerceError("announcement-unknown", UNKNOWN_MESSAGE);
    }
  }

  async function cancelAnnouncement(dropId: string): Promise<void> {
    if (!(await storage.cancel(dropId, clock.now()))) {
      throw new CommerceError(
        "announcement-gone",
        "There is nothing left to cancel. It may have just been sent."
      );
    }
  }

  /** Sends what is due. One that certainly failed is tried again by the next run. */
  async function runScheduledWork(): Promise<void> {
    if (broadcasts === null) {
      return;
    }

    const due = await storage.claim(clock.now());

    await Promise.all(
      due.map(async (dropId) => await deliver(dropId, broadcasts))
    );
  }

  return {
    readAnnouncement,
    previewAnnouncement,
    sendTest,
    scheduleAnnouncement,
    sendAnnouncement,
    cancelAnnouncement,
    runScheduledWork,
  };
}

export async function getDropAnnouncements() {
  return createDropAnnouncements({
    payload: await shopPayload(),
    storage: d1DropAnnouncements(env.DATABASE),
    broadcasts: newsBroadcasts(),
    clock: systemClock,
    // This site's own address in every environment, while `SHOP_URL` is always the live shop's
    siteUrl: env.BETTER_AUTH_URL,
  });
}
