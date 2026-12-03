import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";

/**
 * A small picture of what this product is made of: a ballot. System screens use it instead of a logo or a stock
 * illustration, and each one tells its story on the ballot: a choice that does not exist (404), two marks where one
 * belongs (an error), every row paused (maintenance), and rows filling in one by one (loading). It is decoration
 * only, so it is hidden from assistive technology, and it needs no script.
 */

export type BallotSceneVariant = "missing" | "clash" | "paused" | "loading" | "booked";
type Row = "empty" | "marked" | "hole" | "clash" | "paused";

const LAYOUT: Record<BallotSceneVariant, Row[]> = {
  missing: ["empty", "empty", "hole", "empty"],
  clash: ["clash", "empty", "clash", "empty"],
  paused: ["paused", "paused", "paused", "paused"],
  loading: ["marked", "empty", "marked", "empty"],
  booked: ["empty", "marked", "empty", "empty"],
};

const BOX: Record<Row, string> = {
  empty: "border-border",
  marked: "bg-primary border-primary text-primary-foreground",
  hole: "border-primary text-primary border-dashed",
  clash: "bg-destructive/15 border-destructive text-destructive",
  paused: "border-border",
};

const MARK: Partial<Record<Row, string>> = { marked: "✓", hole: "?", clash: "✓" };

export function BallotScene({ variant, className }: { variant: BallotSceneVariant; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "bg-card animate-in fade-in slide-in-from-bottom-3 grid w-full max-w-xs gap-2 rounded-xl border p-4 duration-700",
        className,
      )}
    >
      {LAYOUT[variant].map((row, index) => (
        <div
          key={index}
          className={cn(
            "border-border flex items-center gap-3 rounded-md border p-3",
            variant === "loading" && "animate-pulse motion-reduce:animate-none",
            row === "paused" && "opacity-50",
          )}
          style={variant === "loading" ? ({ animationDelay: `${index * 160}ms` } as CSSProperties) : undefined}
        >
          <span
            className={cn(
              "flex size-6 shrink-0 items-center justify-center rounded-md border text-sm font-bold",
              BOX[row],
            )}
          >
            {MARK[row]}
          </span>
          <span className="grid flex-1 gap-1.5">
            <span className="bg-foreground/15 h-2 rounded-full" style={{ width: `${70 - index * 9}%` }} />
            <span className="bg-foreground/[0.07] h-2 w-1/3 rounded-full" />
          </span>
        </div>
      ))}
    </div>
  );
}
