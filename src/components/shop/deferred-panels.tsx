import { lazyRouteComponent } from "@tanstack/react-router";
import { useShortcut } from "@ui-sdk/react/shortcuts";
import { useAtomValue, useSetAtom } from "jotai";
import { Suspense } from "react";

import { panelWantedAtom, searchOpenAtom } from "@/atoms/ui";
import { useDeferred } from "@/hooks/use-deferred";

// Unlike React's `lazy`, this reloads the page when a deploy has replaced the file
const Panels = lazyRouteComponent(
  async () => await import("./panels"),
  "Panels"
);

/**
 * The Cart, search, filters, menu and dialogs. They render from the first time one is opened,
 * and their code loads once the page has.
 */
export function DeferredPanels() {
  const setSearchOpen = useSetAtom(searchOpenAtom);

  const ready = useDeferred(Panels, useAtomValue(panelWantedAtom));

  useShortcut(
    "/ mod+k",
    () => {
      setSearchOpen(true);
    },
    { description: "Search" }
  );

  return ready ? (
    <Suspense>
      <Panels />
    </Suspense>
  ) : null;
}
