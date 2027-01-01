import { useRouterState } from "@tanstack/react-router";
import type { RouterState } from "@tanstack/react-router";

const isLeaving = ({
  location,
  resolvedLocation,
}: Pick<RouterState, "location" | "resolvedLocation">) =>
  resolvedLocation !== undefined &&
  location.pathname !== resolvedLocation.pathname;

/** Whether the visitor is on the way to another page. */
export function useIsLeaving(): boolean {
  return useRouterState({ select: isLeaving });
}
