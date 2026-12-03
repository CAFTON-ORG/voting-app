"use client";

import { useId, useState } from "react";

import { cn } from "@/lib/utils";

/**
 * A small trend line for a stat card: one series in the text ink, a soft fill under it, the latest point marked, and a
 * crosshair with the day and value on hover or keyboard focus. One series, so the card's label names it and no legend
 * is needed. Sizes by its container. Screen readers get the label and a list of every value.
 */
export function Sparkline({
  data,
  label,
  unit = "",
  className,
}: {
  data: { label: string; value: number }[];
  /** What the line shows, e.g. "Ballots per day, last 14 days". */
  label: string;
  /** Added after a value in the tooltip, e.g. " ballots". */
  unit?: string;
  className?: string;
}) {
  const gradient = useId();
  const [active, setActive] = useState<number | null>(null);
  if (data.length < 2) return null;

  const W = 100;
  const H = 32;
  const PAD = 3;
  const max = Math.max(...data.map((d) => d.value), 1);
  const x = (i: number) => (i / (data.length - 1)) * W;
  const y = (v: number) => H - PAD - (v / max) * (H - PAD * 2);
  const line = data.map((d, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(2)},${y(d.value).toFixed(2)}`).join(" ");
  const area = `${line} L${W},${H} L0,${H} Z`;
  const last = data.length - 1;
  const shown = active ?? last;

  const pick = (clientX: number, box: DOMRect) =>
    setActive(Math.max(0, Math.min(last, Math.round(((clientX - box.left) / box.width) * last))));

  return (
    <div className={cn("relative", className)}>
      <div
        role="img"
        aria-label={`${label}. ${data.map((d) => `${d.label}: ${d.value}`).join(", ")}.`}
        tabIndex={0}
        className="focus-visible:ring-ring relative h-9 w-full rounded-sm outline-none focus-visible:ring-2"
        onPointerMove={(event) => pick(event.clientX, event.currentTarget.getBoundingClientRect())}
        onPointerLeave={() => setActive(null)}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") setActive((i) => Math.max(0, (i ?? last) - 1));
          if (event.key === "ArrowRight") setActive((i) => Math.min(last, (i ?? last) + 1));
        }}
        onBlur={() => setActive(null)}
      >
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="size-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.16" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={area} fill={`url(#${gradient})`} className="text-foreground" />
          <path
            d={line}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
            strokeLinecap="round"
            className="text-foreground/80"
          />
          {active !== null && (
            <line
              x1={x(active)}
              x2={x(active)}
              y1={0}
              y2={H}
              stroke="currentColor"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
              className="text-muted-foreground/60"
            />
          )}
        </svg>
        {/* The marked point is drawn in HTML so it stays round however wide the card is. */}
        <span
          aria-hidden="true"
          className="bg-foreground ring-card pointer-events-none absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2"
          style={{ left: `${(x(shown) / W) * 100}%`, top: `${(y(data[shown].value) / H) * 100}%` }}
        />
      </div>
      {active !== null && (
        <div
          role="status"
          className="bg-popover text-popover-foreground pointer-events-none absolute bottom-full z-10 mb-1.5 -translate-x-1/2 rounded-md px-2 py-1 text-xs whitespace-nowrap shadow-[0_0_0_1px_var(--border),0_8px_20px_-8px_oklch(0_0_0/0.3)]"
          style={{ left: `clamp(2.5rem, ${(x(active) / W) * 100}%, calc(100% - 2.5rem))` }}
        >
          <span className="text-muted-foreground">{data[active].label}</span>{" "}
          <span className="font-semibold tabular-nums">
            {data[active].value}
            {unit}
          </span>
        </div>
      )}
    </div>
  );
}
