import { timeLeft } from "@/components/shop/countdown";
import { RollNumber } from "@/components/shop/motion/roll-number";

function CountdownUnit({ value, label }: { value: number; label: string }) {
  return (
    <div className="border-hairline bg-surface-elevated/90 flex flex-col items-center gap-1.5 border px-2 py-3.5 backdrop-blur-xs sm:min-w-28 sm:gap-2 sm:px-6 sm:py-5">
      <RollNumber
        className="text-ink font-mono text-2xl leading-none font-medium tracking-tight sm:text-5xl"
        pad={2}
        value={value}
      />
      <span className="eyebrow text-ink-muted">{label}</span>
    </div>
  );
}

export function DropCountdown({
  releaseAt,
  now,
  live,
  releasing = false,
}: {
  releaseAt: string;
  now: number;
  live: boolean;
  releasing?: boolean;
}) {
  if (live || releasing) {
    return (
      <div
        aria-live="polite"
        className="border-hairline bg-surface-elevated/92 inline-flex items-center gap-3 border px-5 py-3 backdrop-blur-xs"
      >
        <span aria-hidden="true" className="status-dot" />
        <span className="eyebrow text-ink">
          {live ? "Drop is Live" : "Releasing…"}
        </span>
      </div>
    );
  }

  const { days, hours, minutes, seconds } = timeLeft(
    Date.parse(releaseAt),
    now
  );

  return (
    <div
      aria-label={`${days} days, ${hours} hours, ${minutes} minutes and ${seconds} seconds until release`}
      className="grid w-full max-w-sm grid-cols-4 gap-2 sm:flex sm:w-auto sm:max-w-none sm:items-center sm:justify-center sm:gap-4"
      role="timer"
    >
      <CountdownUnit label="Days" value={days} />
      <CountdownUnit label="Hours" value={hours} />
      <CountdownUnit label="Min" value={minutes} />
      <CountdownUnit label="Sec" value={seconds} />
    </div>
  );
}
