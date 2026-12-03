import { formatNumber } from "@/lib/format";

/**
 * A journey as narrowing steps: each bar's length is its share of the first step, with the count, that share, and how
 * many of the step before went on. One hue, the text ink, since the steps are one series; every number is written
 * out, so nothing depends on reading the bars. Reads as a list for assistive tech.
 */
export function Funnel({ steps, unit }: { steps: { label: string; value: number }[]; unit: string }) {
  const first = steps[0]?.value ?? 0;
  return (
    <ol className="grid gap-3">
      {steps.map((step, i) => {
        const share = first > 0 ? step.value / first : 0;
        const previous = i > 0 ? steps[i - 1].value : null;
        const kept = previous ? Math.round((step.value / previous) * 100) : null;
        return (
          <li key={step.label} className="grid gap-1.5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-sm">
              <span className="font-medium">
                <span className="text-muted-foreground mr-2 font-mono text-xs tabular-nums">{i + 1}</span>
                {step.label}
              </span>
              <span className="text-muted-foreground tabular-nums">
                <span className="text-foreground font-semibold">{formatNumber(step.value)}</span> {unit}
                {i > 0 && first > 0 && <> · {Math.round(share * 100)}% of step 1</>}
                {kept !== null && previous! > 0 && <> · {kept}% went on</>}
              </span>
            </div>
            <div className="bg-foreground/[0.06] h-2.5 overflow-hidden rounded-full" aria-hidden="true">
              <div
                className="bg-foreground/80 h-full rounded-full"
                style={{ width: `${Math.max(share * 100, step.value > 0 ? 1.5 : 0)}%` }}
              />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
