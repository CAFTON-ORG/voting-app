import { cn } from "@/lib/utils";

/**
 * A dependency-free bar chart for small summaries. For anything interactive
 * (tooltips, zoom, many series) reach for a charting library instead. Exposed to
 * assistive tech as an image with a text summary, plus a visually hidden list of values.
 */
export function BarChart({
  data,
  label,
  className,
  chartClassName,
}: {
  data: { label: string; value: number }[];
  /** Accessible description, e.g. "Projects updated per day this week". */
  label: string;
  className?: string;
  /** Height of the plot area, e.g. "h-56". */
  chartClassName?: string;
}) {
  const max = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div role="img" aria-label={label} className={cn("flex h-40 items-end gap-2", chartClassName)}>
        {data.map((d) => (
          <div key={d.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
            <span className="text-muted-foreground text-xs tabular-nums">{d.value}</span>
            <div
              className="bg-primary/80 hover:bg-primary w-full max-w-10 rounded-t-md transition-colors"
              style={{ height: `${(d.value / max) * 100}%`, minHeight: 4 }}
            />
          </div>
        ))}
      </div>
      <div className="flex gap-2" aria-hidden="true">
        {data.map((d) => (
          <span key={d.label} className="text-muted-foreground flex-1 text-center text-xs">
            {d.label}
          </span>
        ))}
      </div>
      <ul className="sr-only">
        {data.map((d) => (
          <li key={d.label}>
            {d.label}: {d.value}
          </li>
        ))}
      </ul>
    </div>
  );
}
