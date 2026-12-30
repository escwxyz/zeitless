import { GlobeSimpleIcon } from "@phosphor-icons/react";
import { getRouteApi } from "@tanstack/react-router";
import { useSetAtom } from "jotai";

import { destinationOpenAtom } from "@/atoms/ui";
import { cn } from "@/lib/utils";

const layout = getRouteApi("/_frontend");

/** The globe that opens the destination and currency dialog. */
export function DestinationButton({ className }: { className?: string }) {
  const { currency, destination } = layout.useLoaderData();
  const openDestination = useSetAtom(destinationOpenAtom);

  return (
    <button
      aria-label={`Destination and currency: ${destination === null ? "" : `${destination.name}, `}${currency}`}
      className={cn(
        "text-ink hover:text-ink-secondary inline-flex size-11 shrink-0 items-center justify-center transition-colors",
        className
      )}
      onClick={() => {
        openDestination(true);
      }}
      type="button"
    >
      <GlobeSimpleIcon aria-hidden="true" className="size-6" weight="light" />
    </button>
  );
}
