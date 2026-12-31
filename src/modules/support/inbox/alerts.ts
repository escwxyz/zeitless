import { z } from "zod";

import type { InboxAlert } from "./inbox.schema";

const TITLES: Record<InboxAlert["reason"], string> = {
  request: "Someone asks for a person",
  message: "A visitor wrote to you",
  late: "A visitor has waited for 5 minutes",
};

/** Two short tones. Browsers stay silent until Staff have pressed something on the page. */
function chime() {
  const context = new AudioContext();
  const volume = context.createGain();
  volume.gain.value = 0.15;
  volume.connect(context.destination);

  for (const [index, frequency] of [660, 880].entries()) {
    const tone = context.createOscillator();
    tone.frequency.value = frequency;
    tone.connect(volume);
    tone.start(context.currentTime + index * 0.16);
    tone.stop(context.currentTime + index * 0.16 + 0.12);
  }

  setTimeout(() => {
    void context.close();
  }, 1000);
}

export const canAskToNotify = () =>
  "Notification" in globalThis && Notification.permission === "default";

const TOLD = "inbox-alerts-told";

/** The same alert again this soon is another page's copy, or the visitor writing on. */
const SAME_WITHIN_MS = 3000;

/** When Staff were last told of each alert. */
const toldAt = z.record(z.string(), z.number()).catch({});

/** What to remember if Staff should be told of this alert now, or `null` if they just were. */
export function claimAlert(
  stored: string | null,
  { conversationId, reason }: InboxAlert,
  now: number
): string | null {
  const alert = `${conversationId} ${reason}`;

  const recent = Object.entries(
    toldAt.parse(JSON.parse(stored ?? "{}"))
  ).filter(([, at]) => now - at <= SAME_WITHIN_MS);

  return recent.some(([told]) => told === alert)
    ? null
    : JSON.stringify(Object.fromEntries([...recent, [alert, now]]));
}

/**
 * Every open admin page hears of an alert. This lets one of them tell Staff: the one they are
 * looking at, if there is one.
 */
export function inOnePage(alert: InboxAlert, tell: () => void): void {
  const claim = () => {
    const claimed = claimAlert(localStorage.getItem(TOLD), alert, Date.now());

    if (claimed !== null) {
      localStorage.setItem(TOLD, claimed);
      tell();
    }
  };

  setTimeout(
    () => {
      // One page at a time, so two can't both find it untold
      void navigator.locks.request(TOLD, claim);
    },
    document.hasFocus() ? 0 : 200
  );
}

/** Has Staff notice a Conversation, also while they are in another tab or app. */
export function notify(alert: InboxAlert, onOpen: () => void) {
  chime();

  if (
    !("Notification" in globalThis) ||
    Notification.permission !== "granted"
  ) {
    return;
  }

  // One per Conversation, so a visitor who writes three times shows up once
  const notification = new Notification(TITLES[alert.reason], {
    tag: alert.conversationId,
  });

  notification.addEventListener("click", () => {
    window.focus();
    notification.close();
    onOpen();
  });
}
