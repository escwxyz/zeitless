import { MINUTE_MS } from "@/lib/clock";

/** Sending takes seconds, so one that takes longer than this was interrupted. */
export const INTERRUPTED_AFTER_MS = 10 * MINUTE_MS;

export interface AnnouncementRecord {
  sendAt: string;
  /** The Drop's release time when Staff approved this. */
  approvedReleaseAt: string;
  claimedAt: string | null;
  broadcastId: string | null;
}

/**
 * - `none`: Staff can send or schedule one.
 * - `moved`: scheduled, but the Drop's release time changed since, so it won't be sent.
 * - `unknown`: sending was interrupted, and it may have gone out.
 * - `closed`: never sent, and the Drop's release time has passed.
 */
export type AnnouncementStatus =
  | "none"
  | "scheduled"
  | "moved"
  | "sending"
  | "unknown"
  | "sent"
  | "closed";

export function announcementStatus(
  record: AnnouncementRecord | null,
  drop: { releaseAt: string; releasedAt: string | null },
  now: Date
): AnnouncementStatus {
  if (record !== null && record.broadcastId !== null) {
    return "sent";
  }

  if (record !== null && record.claimedAt !== null) {
    return now.getTime() - Date.parse(record.claimedAt) < INTERRUPTED_AFTER_MS
      ? "sending"
      : "unknown";
  }

  if (drop.releasedAt !== null || Date.parse(drop.releaseAt) <= now.getTime()) {
    return "closed";
  }

  if (record === null) {
    return "none";
  }

  return record.approvedReleaseAt === drop.releaseAt ? "scheduled" : "moved";
}
