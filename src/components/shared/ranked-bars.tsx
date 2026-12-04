import { formatNumber } from "@/lib/format";

/**
 * A ranked list as horizontal bars: each name and its count on one line, its bar under them. Plain rows rather than a
 * chart, so a long name wraps instead of being cut, and the bars keep the full width of a phone. One hue, the text ink;
 * the numbers carry the meaning. For "which has the most" questions where the names matter more than an axis.
 */
export function RankedBars({ data, label }: { data: { name: string; value: number }[]; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ol aria-label={label} className="grid gap-3">
      {data.map((d) => (
        <li key={d.name} className="grid gap-1.5">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 break-words">{d.name}</span>
            <span className="text-muted-foreground shrink-0 tabular-nums">
              {formatNumber(d.value)}
              <span className="sr-only"> {label.toLowerCase()}</span>
            </span>
          </div>
          <div aria-hidden="true" className="bg-foreground/[0.06] h-2 overflow-hidden rounded-full">
            <div className="bg-foreground/80 h-full rounded-full" style={{ width: `${(d.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}
