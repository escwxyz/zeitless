import { ArrowRightIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";

import { LocalTime } from "@/components/shop/local-time";
import { useServerNow } from "@/hooks/use-now";
import type { DropSummary } from "@/modules/ecommerce/catalogue/piece-view";

export function NextDrop({
  drop,
  readAt,
}: {
  drop: DropSummary;
  readAt: string;
}) {
  const now = useServerNow(readAt);
  const upcoming = Date.parse(drop.releaseAt) > now;

  return (
    <section
      aria-labelledby="next-drop-title"
      className="archival-light-fallback-drop mt-20 flex flex-col items-center gap-4 px-5 py-16 text-center md:mt-32 md:py-24"
    >
      <p className="eyebrow">{upcoming ? "Next Drop" : "Releasing now"}</p>
      <h2 className="font-editorial text-display" id="next-drop-title">
        {drop.name}
      </h2>
      <LocalTime className="meta-mono text-sm" iso={drop.releaseAt} />
      <Link
        className="edit-link mt-2"
        hash={upcoming ? "reminder" : "pieces"}
        params={{ slug: drop.slug }}
        to="/drops/$slug"
      >
        {upcoming ? "Set a reminder" : "View the Drop"}{" "}
        <ArrowRightIcon aria-hidden="true" />
      </Link>
    </section>
  );
}
