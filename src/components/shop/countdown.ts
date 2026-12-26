/** The parts of the time left until `target`, never negative. */
export function timeLeft(target: number, now: number) {
  const total = Math.max(0, target - now);
  const seconds = Math.floor(total / 1000);

  return {
    total,
    days: Math.floor(seconds / 86_400),
    hours: Math.floor((seconds % 86_400) / 3600),
    minutes: Math.floor((seconds % 3600) / 60),
    seconds: seconds % 60,
  };
}

export const pad2 = (value: number) => String(value).padStart(2, "0");

/** `T–02D 14H 05M`, as the status line shows it. */
export function shortCountdown(target: number, now: number): string {
  const { days, hours, minutes } = timeLeft(target, now);

  return `T–${pad2(days)}D ${pad2(hours)}H ${pad2(minutes)}M`;
}
