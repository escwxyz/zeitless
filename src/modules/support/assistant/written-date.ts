/**
 * Dates as the Assistant should write them. Given 2026-12-28, the model often makes it 26 December,
 * so it only gets dates it can copy. They are in the shop's time zone, where most Customers are.
 */
const SHOP_TIME = { timeZone: "Europe/Berlin" } as const;

const DAY = {
  day: "numeric",
  month: "long",
  year: "numeric",
  ...SHOP_TIME,
} as const;

const dayFormat = new Intl.DateTimeFormat("en-GB", DAY);

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  ...DAY,
  hour: "2-digit",
  minute: "2-digit",
  timeZoneName: "short",
});

/** Such as “28 December 2026”. */
export const writtenDay = (iso: string): string =>
  dayFormat.format(new Date(iso));

/** Such as “28 December 2026 at 18:00 CET”. */
export const writtenTime = (at: Date | string): string =>
  timeFormat.format(new Date(at));
