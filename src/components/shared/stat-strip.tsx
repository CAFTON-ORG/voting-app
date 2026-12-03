import Link from "next/link";

import { cn } from "@/lib/utils";

export interface Stat {
  label: string;
  value: string;
  hint?: string;
  /** Makes the whole cell a link to the list behind the figure. */
  href?: string;
  /** Marks a hint that asks for attention. The words carry the meaning; the color only draws the eye. */
  tone?: "neutral" | "warning";
}

const COLUMNS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-2 xl:grid-cols-4",
};

/**
 * A page's headline figures in one ruled strip, so they read as a single summary and never leave an odd card on its own
 * row. Use two to four.
 */
export function StatStrip({ items, label, className }: { items: Stat[]; label: string; className?: string }) {
  return (
    // The gap shows the border color between cells, which draws the rules at every width.
    <ul
      aria-label={label}
      className={cn("bg-border grid gap-px overflow-hidden rounded-xl border", COLUMNS[items.length], className)}
    >
      {items.map((item) => {
        const body = (
          <>
            <span
              className={cn(
                "text-muted-foreground block text-xs font-medium sm:text-sm",
                // Three narrow cells: room for a two-line label keeps the figures level on a phone.
                items.length === 3 && "max-sm:min-h-10",
              )}
            >
              {item.label}
            </span>
            <span className="mt-1 block text-2xl font-semibold tracking-tight tabular-nums">{item.value}</span>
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
          <li key={item.label} className="bg-card min-w-0">
            {item.href ? (
              <Link
                href={item.href}
                className="hover:bg-accent/60 focus-visible:ring-ring block h-full p-3 transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset sm:p-5"
              >
                {body}
              </Link>
            ) : (
              <div className="h-full p-3 sm:p-5">{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
