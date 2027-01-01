import { useRouter } from "@tanstack/react-router";

import { forgetCurrentUser } from "@/modules/system/auth/current-user";

/** Shows the page again after the signed-in Customer changed something about their Account. */
export function useAccountChange() {
  const router = useRouter();

  return async () => {
    forgetCurrentUser();
    await router.invalidate();
  };
}
