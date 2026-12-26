import { useRouter } from "@tanstack/react-router";

import { forgetCurrentUser } from "@/modules/system/auth/current-user";

/** Moves on after signing in or out, dropping what was loaded for whoever was here before. */
export function useSessionChange() {
  const router = useRouter();

  return async (href: string) => {
    forgetCurrentUser();
    await router.navigate({ href });
    // Includes the page just left, so going back to it loads it again
    router.clearCache();
  };
}
