import { redirect } from "@tanstack/react-router";

import { forgetCurrentUser } from "@/modules/system/auth/current-user";

/**
 * What a page of the Account loaded. Server functions answer `null` to someone who signed out
 * since the layout's guard last looked, for example in another tab.
 */
export async function signedInOnly<T>(
  loading: Promise<T | null>,
  location: { href: string }
): Promise<T> {
  const loaded = await loading;

  if (loaded === null) {
    forgetCurrentUser();

    throw redirect({ search: { redirect: location.href }, to: "/sign-in" });
  }

  return loaded;
}
