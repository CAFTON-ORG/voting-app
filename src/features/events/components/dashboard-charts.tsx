"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Label,
  Pie,
  PieChart,
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  XAxis,
} from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { formatNumber } from "@/lib/format";

/** The categorical palette checked for color-vision deficiency, then a neutral for "Other". */
const SERIES = [
  { light: "#257de0", dark: "#338ced" },
  { light: "#f47230", dark: "#e76624" },
  { light: "#00b894", dark: "#00a888" },
  { light: "#f2a600", dark: "#d28e05" },
  { light: "#ee7fac", dark: "#e24d8b" },
] as const;
const OTHER = { light: "#a3a3a3", dark: "#6b6b6b" };

/** A legend dot in a series color, light or dark: the chart's own color variables only exist inside the chart. */
const swatch = (theme: { light: string; dark: string }) =>
  ({ "--swatch-light": theme.light, "--swatch-dark": theme.dark }) as React.CSSProperties;

function Legend({
  items,
}: {
  items: { key: string; name: string; value: number; share: number; theme: { light: string; dark: string } }[];
}) {
  return (
    <ul className="grid min-w-0 gap-1.5 text-sm">
      {items.map((item) => (
        <li key={item.key} className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden="true"
            className="size-2.5 shrink-0 rounded-full bg-[var(--swatch-light)] dark:bg-[var(--swatch-dark)]"
            style={swatch(item.theme)}
          />
          <span className="min-w-0 flex-1 truncate" title={item.name}>
            {item.name}
          </span>
          <span className="text-muted-foreground shrink-0 tabular-nums">{formatNumber(item.value)}</span>
          <span className="w-10 shrink-0 text-right font-medium tabular-nums">{item.share}%</span>
        </li>
      ))}
    </ul>
  );
}

const dayLabel = (day: string) =>
  new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(`${day}T00:00:00Z`),
  );

/**
 * The dashboard's voting activity: ballots day by day against the two weeks before, ballots by event as a radial bar
 * chart, and who votes by email domain as a donut. Counts only; never who chose what.
 */
export function DashboardCharts({
  daily,
  previousDaily,
  events,
  domains,
}: {
  daily: { day: string; ballots: number }[];
  previousDaily: { day: string; ballots: number }[];
  /** Events with ballots, most first. */
  events: { name: string; ballots: number }[];
  /** Voters by email domain, most first, or null when the viewer may not see voters. */
  domains: { domain: string; voters: number }[] | null;
}) {
  const recent = daily.reduce((n, d) => n + d.ballots, 0);
  const before = previousDaily.reduce((n, d) => n + d.ballots, 0);
  const trend = daily.map((d, i) => ({
    label: dayLabel(d.day),
    current: d.ballots,
    previous: previousDaily[i]?.ballots ?? 0,
  }));
  const trendConfig: ChartConfig = {
    current: { label: "Last 14 days", theme: SERIES[0] },
    previous: { label: "14 days before", theme: OTHER },
  };

  const topEvents = events.filter((e) => e.ballots > 0).slice(0, SERIES.length);
  const eventTotal = topEvents.reduce((n, e) => n + e.ballots, 0);
  const radial = topEvents
    .map((e, i) => ({ key: `e${i}`, name: e.name, ballots: e.ballots, fill: `var(--color-e${i})` }))
    .reverse();
  const radialConfig: ChartConfig = Object.fromEntries(
    topEvents.map((e, i) => [`e${i}`, { label: e.name, theme: SERIES[i] }]),
  );
  const max = Math.max(...topEvents.map((e) => e.ballots), 1);

  const topDomains = (domains ?? []).slice(0, SERIES.length);
  const domainTotal = (domains ?? []).reduce((n, d) => n + d.voters, 0);
  const domainSlices = topDomains.map((d, i) => ({
    key: `d${i}`,
    name: d.domain === "other" ? "Other" : `@${d.domain}`,
    value: d.voters,
    share: domainTotal ? Math.round((d.voters / domainTotal) * 100) : 0,
    theme: d.domain === "other" ? OTHER : SERIES[i],
  }));
  const domainConfig: ChartConfig = Object.fromEntries(
    domainSlices.map((s) => [s.key, { label: s.name, theme: s.theme }]),
  );

  return (
    <div className="grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Voting activity</CardTitle>
          <CardDescription>
            {formatNumber(recent)} ballot{recent === 1 ? "" : "s"} in the last 14 days, against {formatNumber(before)}{" "}
            in the 14 days before.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={trendConfig} className="aspect-auto h-52 w-full">
            <AreaChart data={trend} margin={{ left: 4, right: 4, top: 8 }} accessibilityLayer>
              <CartesianGrid vertical={false} strokeDasharray="3 3" className="stroke-border" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
              <ChartTooltip cursor={{ strokeDasharray: "3 3" }} content={<ChartTooltipContent indicator="line" />} />
              <Area
                dataKey="previous"
                type="monotone"
                stroke="var(--color-previous)"
                strokeDasharray="4 4"
                strokeWidth={2}
                fill="none"
                isAnimationActive={false}
              />
              <Area
                dataKey="current"
                type="monotone"
                stroke="var(--color-current)"
                strokeWidth={2}
                fill="var(--color-current)"
                fillOpacity={0.12}
                isAnimationActive={false}
              />
            </AreaChart>
          </ChartContainer>
          <p className="text-muted-foreground mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
            <span className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-0.5 w-4 rounded bg-[var(--swatch-light)] dark:bg-[var(--swatch-dark)]"
                style={swatch(SERIES[0])}
              />
              Last 14 days
            </span>
            <span className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-0 w-4 border-t-2 border-dashed border-[var(--swatch-light)] dark:border-[var(--swatch-dark)]"
                style={swatch(OTHER)}
              />
              14 days before
            </span>
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {topEvents.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Ballots by event</CardTitle>
              <CardDescription>Your busiest events; each ring is one event, its length its ballots.</CardDescription>
            </CardHeader>
            <CardContent className="@container">
              <div className="grid items-center gap-4 @[30rem]:grid-cols-[10rem_minmax(0,1fr)]">
                <ChartContainer config={radialConfig} className="mx-auto aspect-square w-40">
                  <RadialBarChart
                    data={radial}
                    innerRadius="30%"
                    outerRadius="100%"
                    startAngle={90}
                    endAngle={-270}
                    barSize={10}
                  >
                    <PolarAngleAxis type="number" domain={[0, max]} tick={false} />
                    <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel nameKey="key" />} />
                    <RadialBar
                      dataKey="ballots"
                      background={{ className: "fill-foreground/[0.06]" }}
                      cornerRadius={8}
                      isAnimationActive={false}
                    >
                      {radial.map((r) => (
                        <Cell key={r.key} fill={r.fill} />
                      ))}
                    </RadialBar>
                  </RadialBarChart>
                </ChartContainer>
                <Legend
                  items={topEvents.map((e, i) => ({
                    key: `e${i}`,
                    name: e.name,
                    value: e.ballots,
                    share: eventTotal ? Math.round((e.ballots / eventTotal) * 100) : 0,
                    theme: SERIES[i],
                  }))}
                />
              </div>
            </CardContent>
          </Card>
        )}

        {domainSlices.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Who votes</CardTitle>
              <CardDescription>Voters by the domain of their email address.</CardDescription>
            </CardHeader>
            <CardContent className="@container">
              <div className="grid items-center gap-4 @[30rem]:grid-cols-[10rem_minmax(0,1fr)]">
                <ChartContainer config={domainConfig} className="mx-auto aspect-square w-40">
                  <PieChart>
                    <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel nameKey="key" />} />
                    <Pie
                      data={domainSlices}
                      dataKey="value"
                      nameKey="key"
                      innerRadius={52}
                      outerRadius={80}
                      paddingAngle={2}
                      strokeWidth={0}
                      isAnimationActive={false}
                    >
                      {domainSlices.map((s) => (
                        <Cell key={s.key} fill={`var(--color-${s.key})`} />
                      ))}
                      <Label
                        content={({ viewBox }) =>
                          viewBox && "cx" in viewBox ? (
                            <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
                              <tspan x={viewBox.cx} y={viewBox.cy} className="fill-foreground text-2xl font-semibold">
                                {formatNumber(domainTotal)}
                              </tspan>
                              <tspan
                                x={viewBox.cx}
                                y={(viewBox.cy ?? 0) + 20}
                                className="fill-muted-foreground text-xs"
                              >
                                voters
                              </tspan>
                            </text>
                          ) : null
                        }
                      />
                    </Pie>
                  </PieChart>
                </ChartContainer>
                <Legend items={domainSlices} />
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
