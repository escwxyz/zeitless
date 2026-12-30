import { getRouteApi, useRouter } from "@tanstack/react-router";
import { useState } from "react";

import { REFUSE_ALL } from "./consent";
import type { Consent } from "./consent";
import { setConsent } from "./consent.function";

const layout = getRouteApi("/_frontend");

/**
 * What the visitor agreed to. Load nothing from a category before it is true here: until they
 * have chosen, everything counts as refused.
 */
export function useConsent(): Consent & { asked: boolean } {
  const { consent } = layout.useLoaderData();

  return { ...(consent ?? REFUSE_ALL), asked: consent !== null };
}

/** Saves the visitor's choice. `save` resolves to whether it worked. */
export function useSaveConsent() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function save(consent: Consent): Promise<boolean> {
    setPending(true);
    setFailed(false);

    try {
      await setConsent({ data: consent });
      await router.invalidate({
        filter: ({ routeId }) => routeId === "/_frontend",
      });
      setPending(false);

      return true;
    } catch {
      setFailed(true);
      setPending(false);

      return false;
    }
  }

  return { failed, pending, save };
}
