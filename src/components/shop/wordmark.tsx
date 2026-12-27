import { cn } from "@/lib/utils";

export function Wordmark({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-baseline gap-2", className)}>
      <span className="wordmark-text font-sans font-semibold uppercase">
        {name}
      </span>
      <span className="font-editorial text-ink-muted hidden text-xs italic lg:inline">
        Archive
      </span>
    </span>
  );
}
