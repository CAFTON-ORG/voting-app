"use client";

import { useState } from "react";
import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * A share of a whole as a thin bar, such as listed voters who have voted. The figure beside the bar says the share in
 * words, so the bar only shows it at a glance.
 */
export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  const share = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <div className="grid gap-1.5">
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        className="bg-foreground/[0.08] h-1.5 overflow-hidden rounded-full"
      >
        <div
          className="bg-foreground/80 h-full rounded-full transition-[width] duration-700"
          style={{ width: `${share * 100}%` }}
        />
      </div>
      <span className="text-muted-foreground text-xs tabular-nums">
        {Math.round(share * 100)}% {label.toLowerCase()}
      </span>
    </div>
  );
}

/** The colors of event stages, the same as their status badges (StatusBadge tones). */
const SEGMENT = {
  neutral: "bg-foreground/25",
  info: "bg-sky-500",
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  accent: "bg-violet-500",
  final: "bg-foreground",
} as const;

/**
 * How a set of things splits into stages, as one bar of segments in their status colors with a 2px gap between them.
 * Hover or focus names a segment and its count; the list under it names every stage, so color is never the only signal.
 */
export function SegmentBar({
  segments,
  label,
}: {
  segments: { label: string; value: number; tone: keyof typeof SEGMENT }[];
  label: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const shown = segments.filter((s) => s.value > 0);
  const total = shown.reduce((n, s) => n + s.value, 0);
  if (total === 0) return <div className="bg-foreground/[0.08] h-1.5 rounded-full" aria-hidden="true" />;
  return (
    <div className="relative grid gap-1.5">
      <div
        role="img"
        aria-label={`${label}: ${shown.map((s) => `${s.value} ${s.label}`).join(", ")}`}
        className="flex h-1.5 gap-0.5"
      >
        {shown.map((s, i) => (
          <span
            key={s.label}
            tabIndex={0}
            aria-hidden="true"
            onPointerEnter={() => setActive(i)}
            onPointerLeave={() => setActive(null)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
            className={cn(
              "focus-visible:ring-ring h-full rounded-full transition-opacity outline-none first:rounded-l-full last:rounded-r-full focus-visible:ring-2",
              SEGMENT[s.tone],
              active !== null && active !== i && "opacity-40",
            )}
            style={{ flexGrow: s.value, flexBasis: 0, minWidth: "0.375rem" }}
          />
        ))}
      </div>
      <span className="text-muted-foreground flex flex-wrap gap-x-2.5 gap-y-0.5 text-xs">
        {shown.map((s, i) => (
          <span key={s.label} className={cn("flex items-center gap-1", active === i && "text-foreground")}>
            <span aria-hidden="true" className={cn("size-1.5 rounded-full", SEGMENT[s.tone])} />
            <span className="tabular-nums">{s.value}</span> {s.label}
          </span>
        ))}
      </span>
    </div>
  );
}

/**
 * The change against the period before, as an arrow and words: "+40% vs previous 14 days". In the text ink, not green
 * or red: more ballots is not good or bad in itself.
 */
export function TrendLabel({ now, before, period }: { now: number; before: number; period: string }) {
  const change = before === 0 ? (now === 0 ? 0 : null) : Math.round(((now - before) / before) * 100);
  const Icon = change === null || change > 0 ? ArrowUpRight : change < 0 ? ArrowDownRight : ArrowRight;
  return (
    <span className="text-muted-foreground inline-flex items-center gap-1 text-xs">
      <Icon className="text-foreground size-3.5" aria-hidden="true" />
      <span className="text-foreground font-medium tabular-nums">
        {change === null ? "New" : `${change > 0 ? "+" : ""}${change}%`}
      </span>
      vs {period}
    </span>
  );
}
