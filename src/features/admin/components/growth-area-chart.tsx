"use client";

import { useState } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { SelectInput } from "@/components/shared/select-field";
import { CardAction, CardContent, CardDescription, CardHeader, CardTitle, Card } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

import { periodTotals, type GrowthDay, type GrowthKey } from "../rules/insights";
import { SERIES } from "./chart-palette";
import { Delta } from "./delta";

const RANGES = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
] as const;

const METRICS: { key: GrowthKey; label: string; unit: string }[] = [
  { key: "ballots", label: "Ballots cast", unit: "ballots" },
  { key: "users", label: "New people", unit: "people" },
  { key: "organizations", label: "New organizations", unit: "organizations" },
];

// One series at a time, so one hue: the three figures differ by orders of magnitude and would flatten each other.
const config = {
  ballots: { label: "Ballots cast", theme: SERIES[0] },
  users: { label: "New people", theme: SERIES[0] },
  organizations: { label: "New organizations", theme: SERIES[0] },
} satisfies ChartConfig;

const dayLabel = new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", timeZone: "UTC" });
const fullDay = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "UTC" });
const asDate = (day: string) => new Date(`${day}T00:00:00Z`);

/**
 * Platform growth per day, as the shadcn interactive area chart: pick the figure in the header (each shows its total
 * and change for the range) and the range in the corner. Receives 180 days so the last 90 can be compared with the 90
 * before them.
 */
export function GrowthAreaChart({ data }: { data: GrowthDay[] }) {
  const [range, setRange] = useState<string>("30");
  const [metric, setMetric] = useState<GrowthKey>("ballots");
  const days = Number(range);
  const shown = data.slice(-days);
  const current = METRICS.find((m) => m.key === metric) ?? METRICS[0];
  const total = periodTotals(data, metric, days).now;

  return (
    <Card className="gap-0 py-0">
      <CardHeader className="border-b py-5">
        <CardTitle>Platform growth</CardTitle>
        <CardDescription>Per day across every organization. Pick a figure and a range.</CardDescription>
        <CardAction>
          <SelectInput
            aria-label="Range"
            className="w-36"
            value={range}
            onValueChange={(next) => next && setRange(next)}
            options={RANGES}
          />
        </CardAction>
      </CardHeader>
      <div role="group" aria-label="Figure shown" className="grid grid-cols-3 border-b">
        {METRICS.map((m) => {
          const totals = periodTotals(data, m.key, days);
          const active = m.key === metric;
          return (
            <button
              key={m.key}
              type="button"
              aria-pressed={active}
              onClick={() => setMetric(m.key)}
              className={cn(
                "focus-visible:ring-ring relative flex flex-col gap-1 border-l px-4 py-3 text-left outline-none first:border-l-0 focus-visible:ring-2 focus-visible:ring-inset sm:px-6 sm:py-4",
                active ? "bg-muted/50" : "hover:bg-muted/30",
              )}
            >
              <span className="text-muted-foreground text-xs">{m.label}</span>
              <span className="font-display text-lg font-semibold tabular-nums sm:text-2xl">
                {formatNumber(totals.now)}
              </span>
              <span className="max-sm:hidden">
                <Delta now={totals.now} before={totals.before} period={`the ${days} days before`} />
              </span>
              {active && <span aria-hidden="true" className="bg-foreground absolute inset-x-0 bottom-0 h-px" />}
            </button>
          );
        })}
      </div>
      <CardContent className="px-2 pt-4 pb-4 sm:px-6">
        <ChartContainer
          config={config}
          className="aspect-auto h-64 w-full"
          role="img"
          aria-label={`${current.label} per day, last ${days} days: ${formatNumber(total)} in all`}
        >
          <AreaChart data={shown} margin={{ left: 0, right: 8, top: 8 }} accessibilityLayer>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="day"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={32}
              tickFormatter={(day: string) => dayLabel.format(asDate(day))}
            />
            <YAxis tickLine={false} axisLine={false} width={32} allowDecimals={false} />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  indicator="line"
                  labelFormatter={(_, payload) => {
                    const day = payload?.[0]?.payload?.day as string | undefined;
                    return day ? fullDay.format(asDate(day)) : "";
                  }}
                />
              }
            />
            <Area
              key={metric}
              dataKey={metric}
              type="monotone"
              stroke={`var(--color-${metric})`}
              strokeWidth={2}
              fill={`var(--color-${metric})`}
              fillOpacity={0.14}
              dot={false}
              activeDot={{ r: 4 }}
            />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
