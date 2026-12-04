import Link from "next/link";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export interface Stat {
  label: string;
  value: string;
  hint?: string;
  /** Makes the whole cell a link to the list behind the figure. */
  href?: string;
  /** Marks a hint that asks for attention. The words carry the meaning; the color only draws the eye. */
  tone?: "neutral" | "warning";
  /** A small icon beside the label, saying at a glance what the figure is about. */
  icon?: LucideIcon;
  /** A small graphic under the figure: a trend line, a meter or a split by stage. */
  visual?: ReactNode;
  /** A line beside the figure, such as the change against the period before. */
  trend?: ReactNode;
}

const COLUMNS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-3",
  4: "grid-cols-2 xl:grid-cols-4",
};

/**
 * A page's headline figures in one ruled strip, so they read as a single summary and never leave an odd card on its own
 * row. Use two to four.
 */
export function StatStrip({ items, label, className }: { items: Stat[]; label: string; className?: string }) {
  // Four cells with a graphic or a trend need more than half a phone's width: one per row there, two from `sm`.
  const roomy = items.length === 4 && items.some((item) => item.visual || item.trend);
  return (
    // The gap shows the border color between cells, which draws the rules at every width.
    <ul
      aria-label={label}
      className={cn(
        "bg-border grid gap-px overflow-hidden rounded-xl border",
        roomy ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4" : COLUMNS[items.length],
        className,
      )}
    >
      {items.map((item) => {
        const body = (
          <>
            <span
              className={cn(
                "text-muted-foreground flex items-center gap-2 text-xs font-medium sm:text-sm",
                // Three narrow cells: room for a two-line label keeps the figures level on a phone.
                items.length === 3 && "max-sm:min-h-10",
              )}
            >
              {item.icon && (
                <span
                  aria-hidden="true"
                  className="bg-foreground/[0.06] text-foreground/70 flex size-7 shrink-0 items-center justify-center rounded-lg"
                >
                  <item.icon className="size-3.5" />
                </span>
              )}
              {item.label}
            </span>
            <span className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-2xl font-semibold tracking-tight tabular-nums">{item.value}</span>
              {item.trend}
            </span>
            {item.hint && (
              <span
                className={cn(
                  "mt-1 block text-xs",
                  item.tone === "warning" ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground",
                )}
              >
                {item.hint}
              </span>
            )}
          </>
        );
        return (
          <li key={item.label} className="bg-card flex min-w-0 flex-col">
            {item.href ? (
              <Link
                href={item.href}
                className={cn(
                  "hover:bg-accent/60 focus-visible:ring-ring block p-3 transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset sm:p-5",
                  item.visual ? "pb-2 sm:pb-3" : "h-full",
                )}
              >
                {body}
              </Link>
            ) : (
              <div className={cn("p-3 sm:p-5", item.visual ? "pb-2 sm:pb-3" : "h-full")}>{body}</div>
            )}
            {/* Under the link, not in it: the graphic answers hover and keyboard focus itself. */}
            {item.visual && <div className="mt-auto px-3 pb-3 sm:px-5 sm:pb-5">{item.visual}</div>}
          </li>
        );
      })}
    </ul>
  );
}
