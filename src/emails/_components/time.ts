/** A moment readers in any country can place. */
// `timeZoneName` can't be combined with `dateStyle`, so the zone is written out
export const formatTime = (iso: string) =>
  `${new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(iso))} UTC`;
