import { extractID } from "payload/shared";

/** The ID a relationship field holds, whether or not Payload populated it. */
export function relationId(
  value: string | { id: string } | null | undefined
): string | undefined {
  return value === null || value === undefined ? undefined : extractID(value);
}
