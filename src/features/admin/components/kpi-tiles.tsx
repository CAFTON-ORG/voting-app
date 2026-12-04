"use client";

import Link from "next/link";
import { Area, AreaChart, PolarAngleAxis, RadialBar, RadialBarChart } from "recharts";

import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import { cn } from "@/lib/utils";

import { share } from "../rules/insights";
import { SERIES } from "./chart-palette";
import { Delta } from "./delta";

export interface Kpi {
  label: string;
  value: string;
  hint?: string;
  href?: string;
  /** The change against the period before. */
  delta?: { now: number; before: number; period: string };
  /** A trend under the figure: one value per day, oldest first. */
  spark?: { values: number[]; label: string };
  /** A share of a whole, drawn as a small ring beside the figure. */
  ring?: { value: number; max: number; label: string };
}

const sparkConfig = { value: { label: "Value", theme: SERIES[0] } } satisfies ChartConfig;

function Spark({ values, label }: { values: number[]; label: string }) {
  const data = values.map((value, i) => ({ i, value }));
  const first = values[0] ?? 0;
  const last = values.at(-1) ?? 0;
  return (
    <ChartContainer
      config={sparkConfig}
      className="aspect-auto h-10 w-full"
      role="img"
      aria-label={`${label}: from ${first} to ${last}`}
    >
      <AreaChart data={data} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
        <Area
          dataKey="value"
          type="monotone"
          stroke="var(--color-value)"
          strokeWidth={1.5}
          fill="var(--color-value)"
          fillOpacity={0.12}
          isAnimationActive={false}
          dot={false}
        />
      </AreaChart>
    </ChartContainer>
  );
}

function MiniRing({ value, max, label }: { value: number; max: number; label: string }) {
  const percent = share(value, max);
  return (
    <ChartContainer
      config={{ share: { label, theme: SERIES[0] } }}
      className="aspect-square size-14 shrink-0"
      role="img"
      aria-label={`${percent}% ${label}`}
    >
      <RadialBarChart
        data={[{ name: "share", value: percent, fill: "var(--color-share)" }]}
        startAngle={90}
        endAngle={-270}
        innerRadius="72%"
        outerRadius="100%"
      >
        <PolarAngleAxis type="number" domain={[0, 100]} tick={false} axisLine={false} />
        <RadialBar dataKey="value" background cornerRadius={8} isAnimationActive={false} />
        <text
          x="50%"
          y="50%"
          textAnchor="middle"
          dominantBaseline="middle"
          className="fill-foreground text-[0.6rem] font-semibold tracking-tight"
        >
          {percent}%
        </text>
      </RadialBarChart>
    </ChartContainer>
  );
}

/**
 * The headline figures as a row of tiles: the figure, its change against the period before, and a small trend or
 * share under it. Two to four tiles.
 */
export function KpiTiles({ items, label }: { items: Kpi[]; label: string }) {
  return (
    <ul
      aria-label={label}
      className={cn(
        "grid gap-4",
        items.length === 4 ? "sm:grid-cols-2 xl:grid-cols-4" : items.length === 3 ? "md:grid-cols-3" : "sm:grid-cols-2",
      )}
    >
      {items.map((item) => {
        const body = (
          <>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-muted-foreground block text-sm font-medium">{item.label}</span>
                <span className="font-display mt-1 block text-2xl font-semibold tracking-tight tabular-nums">
                  {item.value}
                </span>
              </div>
              {item.ring && <MiniRing {...item.ring} />}
            </div>
            {item.delta && <Delta {...item.delta} />}
            {item.hint && <span className="text-muted-foreground block text-xs">{item.hint}</span>}
            {item.spark && (
              <div className="-mx-1 mt-auto pt-1">
                <Spark {...item.spark} />
              </div>
            )}
          </>
        );
        const tile =
          "bg-card text-card-foreground shadow-card flex h-full flex-col gap-2 rounded-2xl p-5 transition-colors";
        return (
          <li key={item.label}>
            {item.href ? (
              <Link
                href={item.href}
                className={cn(tile, "hover:bg-muted/40 focus-visible:ring-ring outline-none focus-visible:ring-2")}
              >
                {body}
              </Link>
            ) : (
              <div className={tile}>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
