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
