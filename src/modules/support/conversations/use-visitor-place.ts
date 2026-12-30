import { getRouteApi } from "@tanstack/react-router";

import type { VisitorPlace } from "./conversation.schema";

const layout = getRouteApi("/_frontend");

/** Reads where the visitor is when they send a message. */
export function useVisitorPlace(): () => VisitorPlace {
  const { currency, destination } = layout.useLoaderData();

  return () => ({
    page: window.location.pathname,
    currency,
    country: destination?.country ?? null,
  });
}
