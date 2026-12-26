import { useSyncExternalStore } from "react";

const subscribe = () => () => {
  // The visitor's time zone doesn't change while the page is open
};

const FORMAT: Intl.DateTimeFormatOptions = {
  weekday: "short",
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZoneName: "short",
};

/**
 * A moment in the visitor's own time zone. The server doesn't know it, so it renders UTC and the
 * browser swaps in local time after hydrating.
 */
export function LocalTime({
  iso,
  className,
}: {
  iso: string;
  className?: string;
}) {
  const local = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );

  return (
    <time className={className} dateTime={iso}>
      {new Date(iso).toLocaleString(
        "en-GB",
        local ? FORMAT : { ...FORMAT, timeZone: "UTC" }
      )}
    </time>
  );
}
