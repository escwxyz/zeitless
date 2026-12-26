import { getCurrentUser } from "./auth.function";
import type { CurrentUser } from "./auth.function";

const MAX_AGE_MS = 30_000;

let cached:
  | { expiresAt: number; user: Promise<CurrentUser | null> }
  | undefined;

/** Call when someone signs in or out without a full page load. */
export function forgetCurrentUser() {
  cached = undefined;
}

async function readCurrentUser() {
  try {
    return await getCurrentUser();
  } catch (error) {
    forgetCurrentUser();

    throw error;
  }
}

/**
 * The signed-in user for route guards. Every navigation and link hover runs those, so the
 * browser reuses the answer briefly. It only decides what to show: server functions check the
 * session themselves.
 */
export async function loadCurrentUser(): Promise<CurrentUser | null> {
  // The server handles many visitors in one process, so nothing is kept there
  if (typeof document === "undefined") {
    return await getCurrentUser();
  }

  if (cached === undefined || cached.expiresAt <= Date.now()) {
    cached = { expiresAt: Date.now() + MAX_AGE_MS, user: readCurrentUser() };
  }

  return await cached.user;
}
