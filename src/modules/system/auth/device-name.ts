// In this order, as browsers also name the ones they descend from
const BROWSERS: readonly (readonly [string, RegExp])[] = [
  ["Edge", /Edg(?:e|A|iOS)?\//u],
  ["Opera", /OPR\//u],
  ["Samsung Internet", /SamsungBrowser\//u],
  ["Firefox", /(?:Firefox|FxiOS)\//u],
  ["Chrome", /(?:Chrome|CriOS)\//u],
  ["Safari", /Safari\//u],
];

const SYSTEMS: readonly (readonly [string, RegExp])[] = [
  ["iPhone", /iPhone/u],
  ["iPad", /iPad/u],
  ["Android", /Android/u],
  ["Windows", /Windows/u],
  ["Mac", /Macintosh/u],
  ["Linux", /Linux/u],
];

const nameIn = (
  names: readonly (readonly [string, RegExp])[],
  userAgent: string
) => names.find(([, pattern]) => pattern.test(userAgent))?.[0];

/** A browser and device a Customer recognizes, such as "Safari on iPhone". */
export function deviceName(userAgent: string | null | undefined): string {
  const browser = nameIn(BROWSERS, userAgent ?? "");
  const system = nameIn(SYSTEMS, userAgent ?? "");

  if (browser === undefined) {
    return system ?? "Unknown device";
  }

  return system === undefined ? browser : `${browser} on ${system}`;
}
