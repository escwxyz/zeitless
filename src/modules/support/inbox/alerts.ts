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

const LAST_TOLD = "inbox-last-told";

/** The same alert again this soon is another page's copy, or the visitor writing on. */
const SAME_WITHIN_MS = 3000;

const told = z.object({ alert: z.string(), at: z.number() });

/**
 * Every open admin page hears of an alert. This lets one of them tell Staff: the one they are
 * looking at, if there is one.
 */
export function inOnePage(
  { conversationId, reason }: InboxAlert,
  tell: () => void
): void {
  const alert = `${conversationId} ${reason}`;

  const claim = () => {
    const last = told.safeParse(
      JSON.parse(localStorage.getItem(LAST_TOLD) ?? "null")
    );

    if (
      last.data?.alert !== alert ||
      Date.now() - last.data.at > SAME_WITHIN_MS
    ) {
      localStorage.setItem(
        LAST_TOLD,
        JSON.stringify({ alert, at: Date.now() } satisfies z.infer<typeof told>)
      );
      tell();
    }
  };

  setTimeout(
    () => {
      // One page at a time, so two can't both find it untold
      void navigator.locks.request(LAST_TOLD, claim);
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
