import { cn } from "@/lib/utils";

export function Wordmark({
  name,
  className,
  tagline = true,
}: {
  name: string;
  className?: string;
  tagline?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-baseline gap-2", className)}>
      <span className="wordmark-text font-sans font-semibold uppercase">
        {name}
      </span>
      {tagline ? (
        <span className="font-editorial text-ink-muted hidden text-xs italic lg:inline">
          Archive
        </span>
      ) : null}
    </span>
  );
}
