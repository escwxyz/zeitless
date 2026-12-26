import { RulerIcon } from "@phosphor-icons/react";
import { useAtom } from "jotai";

import { showYourFitAtom, yourFitAtom } from "@/atoms/fit";
import { useInView } from "@/hooks/use-in-view";
import { cn } from "@/lib/utils";

interface Measurement {
  name: string;
  cm: number;
}

const TICK_CM = 5;

const formatDelta = (delta: number) =>
  `${delta > 0 ? "+" : ""}${delta.toFixed(1)} cm`;

export function Measurements({
  measurements,
  category,
  embedded = false,
}: {
  measurements: Measurement[];
  category: string;
  embedded?: boolean;
}) {
  const { ref, inView } = useInView<HTMLDivElement>();
  const [showFit, setShowFit] = useAtom(showYourFitAtom);
  const [yourFit, setYourFit] = useAtom(yourFitAtom);
  const mine = yourFit[category] ?? {};

  const longest = Math.max(
    ...measurements.map(({ cm }) => cm),
    ...(showFit ? Object.values(mine) : [])
  );

  const scale = Math.ceil(longest / TICK_CM) * TICK_CM + TICK_CM;
  const percent = (cm: number) => `${((cm / scale) * 100).toFixed(2)}%`;

  const setMine = (name: string, value: string) => {
    const cm = Number(value);

    const rest = Object.fromEntries(
      Object.entries(mine).filter(([other]) => other !== name)
    );

    setYourFit({
      ...yourFit,
      [category]:
        Number.isFinite(cm) && cm > 0 ? { ...rest, [name]: cm } : rest,
    });
  };

  return (
    <div
      className={cn(
        "flex flex-col gap-5",
        !embedded && "border-hairline border-t pt-6"
      )}
      data-in-view={inView ? "" : undefined}
      ref={ref}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        {embedded ? (
          <p className="text-ink-muted text-xs">
            Measured flat in centimetres.
          </p>
        ) : (
          <h2 className="eyebrow text-ink-muted">Measurements · Laid Flat</h2>
        )}
        <button
          aria-pressed={showFit}
          className={cn(
            "eyebrow inline-flex min-h-9 items-center gap-2 border px-3 transition-colors",
            showFit
              ? "border-ink bg-ink text-surface-elevated"
              : "border-hairline-strong text-ink hover:bg-surface-subtle"
          )}
          onClick={() => {
            setShowFit(!showFit);
          }}
          type="button"
        >
          <RulerIcon aria-hidden="true" className="size-3.5" />
          Compare Your Fit
        </button>
      </div>

      {showFit ? (
        <p className="bg-surface-subtle text-ink-secondary p-3.5 text-xs leading-relaxed text-pretty">
          Measure a similar garment laid flat and enter its dimensions below.
          Numbers are saved only in this browser per Category ({category}).
        </p>
      ) : null}

      <ul className="flex flex-col gap-4">
        {measurements.map(({ name, cm }, index) => {
          const yours = mine[name];

          return (
            <li className="flex flex-col gap-2" key={name}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-ink text-sm font-medium">{name}</span>
                <span className="flex items-baseline gap-3">
                  {showFit && yours !== undefined ? (
                    <span className="meta-mono text-accent font-medium">
                      {formatDelta(cm - yours)}
                    </span>
                  ) : null}
                  <span className="meta-mono text-ink text-base font-medium">
                    {cm} <span className="text-ink-muted text-xs">cm</span>
                  </span>
                </span>
              </div>

              <div
                className="ruler-track"
                style={{ "--tick": percent(TICK_CM) }}
              >
                <span
                  className="ruler-fill bg-ink"
                  style={{ "--w": percent(cm), "--i": index }}
                />
                {showFit && yours !== undefined ? (
                  <span
                    aria-hidden="true"
                    className="ruler-fill ruler-hatch top-1/2"
                    style={{ "--w": percent(yours), "--i": index }}
                  />
                ) : null}
              </div>

              {showFit ? (
                <label className="meta-mono text-ink-muted flex items-center gap-2 text-xs">
                  <span>Your {name.toLowerCase()}</span>
                  <input
                    className="border-hairline-strong focus:border-ink text-ink w-20 border-b bg-transparent py-1 text-right font-mono text-base outline-none sm:text-sm"
                    defaultValue={yours}
                    inputMode="decimal"
                    min={0}
                    onChange={(event) => {
                      setMine(name, event.target.value);
                    }}
                    placeholder="—"
                    step={0.5}
                    type="number"
                  />
                  <span>cm</span>
                </label>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
