import { ArrowDown } from "lucide-react";

import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

import { funnelSteps } from "../rules/insights";
import { SERIES_BG, SERIES_TEXT } from "./chart-palette";

/**
 * A journey as a real funnel: each step a centered band as wide as its share of the first step, joined to the next by
 * a tapering neck, with the share that went on and the number that stopped written between them. One hue; the words
 * carry every figure, and the biggest drop is named under it.
 */
export function FunnelChart({
  steps,
  unit,
}: {
  steps: { label: string; value: number }[];
  /** What is counted, for the sentence under the funnel ("organizations", "openings"). */
  unit: string;
}) {
  const view = funnelSteps(steps);
  if (view.length === 0 || view[0].value === 0) {
    return <p className="text-muted-foreground text-sm">Nothing to show for this period yet.</p>;
  }
  // A band never disappears: a step with a handful still shows as a sliver.
  const width = (ofFirst: number) => Math.max(ofFirst, 3);
  const biggest = view
    .slice(1)
    .reduce<(typeof view)[number] | null>(
      (worst, s) => (!worst || (s.dropped ?? 0) > (worst.dropped ?? 0) ? s : worst),
      null,
    );
  const biggestIndex = biggest ? view.indexOf(biggest) : -1;

  return (
    <div className="grid gap-4">
      <ol className="grid">
        {view.map((s, i) => {
          const next = view[i + 1];
          return (
            <li key={s.label} className="grid">
              <div className="grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)] items-center gap-4 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
                <div className="min-w-0">
                  <span className="block truncate text-sm font-medium">{s.label}</span>
                  <span className="text-muted-foreground text-xs tabular-nums">
                    <span className="text-foreground font-medium">{formatNumber(s.value)}</span>
                    {i > 0 && <> · {s.ofFirst}% of the first step</>}
                  </span>
                </div>
                <div className="flex h-9 items-center justify-center" aria-hidden="true">
                  <div
                    className={cn("h-full rounded-md", SERIES_BG, i === 0 ? "opacity-100" : "opacity-90")}
                    style={{ width: `${width(s.ofFirst)}%` }}
                  />
                </div>
              </div>
              {next && (
                <div className="grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)] items-center gap-4 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
                  <div
                    className={cn(
                      "flex items-center gap-1.5 py-1 text-xs",
                      i + 1 === biggestIndex && (next.dropped ?? 0) > 0 ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    <ArrowDown className={cn("size-3.5 shrink-0", SERIES_TEXT)} aria-hidden="true" />
                    <span className="tabular-nums">
                      <span className="font-medium">{next.fromPrevious}% went on</span>
                      {(next.dropped ?? 0) > 0 && <> · {formatNumber(next.dropped ?? 0)} stopped</>}
                    </span>
                  </div>
                  <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="h-7 w-full" aria-hidden="true">
                    <polygon
                      className={cn("fill-current opacity-20", SERIES_TEXT)}
                      points={[
                        `${50 - width(s.ofFirst) / 2},0`,
                        `${50 + width(s.ofFirst) / 2},0`,
                        `${50 + width(next.ofFirst) / 2},10`,
                        `${50 - width(next.ofFirst) / 2},10`,
                      ].join(" ")}
                    />
                  </svg>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <div className="text-muted-foreground flex flex-wrap gap-x-6 gap-y-1 border-t pt-3 text-xs">
        <span>
          From first to last step:{" "}
          <span className="text-foreground font-medium tabular-nums">{view.at(-1)?.ofFirst ?? 0}%</span>
        </span>
        {biggest && (biggest.dropped ?? 0) > 0 && (
          <span>
            Biggest drop: <span className="text-foreground font-medium">{view[biggestIndex - 1].label}</span> to{" "}
            <span className="text-foreground font-medium">{biggest.label}</span>,{" "}
            <span className="tabular-nums">
              {formatNumber(biggest.dropped ?? 0)} {unit}
            </span>
          </span>
        )}
      </div>
    </div>
  );
}
