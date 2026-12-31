import { useEffect, useState } from "react";

import { DAY_MS, MINUTE_MS } from "@/lib/clock";

const HOUR_MS = 60 * MINUTE_MS;

function ago(ms: number): string {
  if (ms < MINUTE_MS) {
    return "now";
  }

  if (ms < HOUR_MS) {
    return `${Math.floor(ms / MINUTE_MS)} min`;
  }

  return ms < DAY_MS
    ? `${Math.floor(ms / HOUR_MS)} h`
    : `${Math.floor(ms / DAY_MS)} d`;
}

/** How long ago something was, which keeps counting. */
export function TimeAgo({ at }: { at: number }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 15_000);

    return () => {
      clearInterval(timer);
    };
  }, []);

  return (
    <time dateTime={new Date(at).toISOString()}>
      {ago(Math.max(0, now - at))}
    </time>
  );
}
