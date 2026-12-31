/**
 * What stands for a visitor's internet connection. An IPv6 connection has countless addresses, which
 * share their first four groups.
 */
export function networkOf(address: string | null | undefined): string | null {
  if (address === null || address === undefined || address === "") {
    return null;
  }

  if (!address.includes(":")) {
    return address;
  }

  const [head = [], tail = []] = address
    .split("::")
    .map((part) => part.split(":").filter((group) => group !== ""));

  const zeros = Array.from(
    { length: Math.max(0, 8 - head.length - tail.length) },
    () => "0"
  );

  return [...head, ...zeros, ...tail].slice(0, 4).join(":");
}
