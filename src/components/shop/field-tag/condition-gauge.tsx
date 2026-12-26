import { cn } from "@/lib/utils";

const SCALE = ["Deadstock", "Like new", "Good", "Worn"];

export function ConditionGauge({
  condition,
  note,
}: {
  condition: string;
  note: string | null;
}) {
  const at = SCALE.indexOf(condition);

  return (
    <div className="border-hairline flex flex-col gap-3 border-t pt-6">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="eyebrow text-ink-muted">Condition</h2>
        <span className="meta-mono text-ink">
          {condition} ({String(at + 1).padStart(2, "0")} / 04)
        </span>
      </div>
      <ol
        aria-label={`Condition: ${condition}`}
        className="grid grid-cols-4 gap-1.5"
      >
        {SCALE.map((step, index) => (
          <li
            aria-current={index === at ? "step" : undefined}
            className="flex flex-col gap-1.5"
            key={step}
          >
            <span
              className={cn(
                "h-1.5 transition-colors",
                index === at ? "bg-ink" : "bg-hairline"
              )}
            />
            <span
              className={cn(
                "meta-mono text-xs",
                index === at ? "text-ink font-medium" : "text-ink-muted"
              )}
            >
              {step}
            </span>
          </li>
        ))}
      </ol>
      {note === null ? null : (
        <p className="text-ink-secondary text-sm leading-relaxed text-pretty">
          {note}
        </p>
      )}
    </div>
  );
}
