import { getRouteApi } from "@tanstack/react-router";
import { useEffect } from "react";

import { useConsent } from "@/modules/system/consent/use-consent";

import { startAnalytics, stopAnalytics } from "./analytics";

const layout = getRouteApi("/_frontend");

/** Runs analytics on the storefront for as long as the visitor allows it. */
export function Analytics() {
  const { analyticsProject } = layout.useLoaderData();
  const { currentUser } = layout.useRouteContext();
  const { analytics } = useConsent();
  const customerId = currentUser?.id ?? null;
  const isNew = currentUser?.isNew ?? false;

  useEffect(() => {
    if (!analytics || analyticsProject === null) {
      stopAnalytics();

      return;
    }

    void startAnalytics(
      analyticsProject,
      customerId === null ? null : { id: customerId, isNew }
    );
  }, [analytics, analyticsProject, customerId, isNew]);

  return null;
}
