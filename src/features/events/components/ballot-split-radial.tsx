"use client";

import { Label, PolarAngleAxis, PolarRadiusAxis, RadialBar, RadialBarChart } from "recharts";

import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { formatNumber } from "@/lib/format";

/** The categorical palette checked for color-vision deficiency (blue, orange, aqua), then a neutral for the rest. */
const SERIES = [
  { light: "#257de0", dark: "#338ced" },
  { light: "#f47230", dark: "#e76624" },
  { light: "#00b894", dark: "#00a888" },
] as const;
const OTHER = { light: "#a3a3a3", dark: "#6b6b6b" };

/** A legend dot in a series color, light or dark: the chart's own color variables only exist inside the chart. */
const swatch = (theme: { light: string; dark: string }) =>
  ({ "--swatch-light": theme.light, "--swatch-dark": theme.dark }) as React.CSSProperties;

/**
 * How one question's ballots split, as a stacked half-ring: the top three choices and the rest, with the ballots in
 * the middle. Only for an event whose voting has ended (counts are never shown while it is open). Every arc is named
 * with its count and share in the legend under it, so the colors are never the only way to read it.
 */
export function BallotSplitRadial({
  title,
  ballots,
  options,
}: {
  /** The question the split is for. */
  title: string;
  ballots: number;
  /** Choices with their votes, most first. */
  options: { name: string; votes: number }[];
}) {
  const top = options.slice(0, SERIES.length).filter((o) => o.votes > 0);
  const other = options.slice(top.length).reduce((n, o) => n + o.votes, 0);
  const slices = [
    ...top.map((o, i) => ({
      key: `c${i}`,
      name: o.name,
      votes: o.votes,
      theme: SERIES[i] as { light: string; dark: string },
    })),
    ...(other > 0 ? [{ key: "other", name: "Other", votes: other, theme: OTHER }] : []),
  ];
  const total = slices.reduce((n, s) => n + s.votes, 0);
  if (total === 0) return null;
  const config: ChartConfig = Object.fromEntries(
    slices.map((s, i) => [s.key, { label: s.name, theme: s.key === "other" ? OTHER : SERIES[i] }]),
  );
  const row = Object.fromEntries(slices.map((s) => [s.key, s.votes]));

  return (
    <div className="grid gap-2">
      <ChartContainer config={config} className="mx-auto aspect-[2/1] w-full max-w-72">
        <RadialBarChart data={[row]} endAngle={180} innerRadius={76} outerRadius={112} cy="100%">
          {/* The half circle is the whole: every choice's arc is its share of the ballots. */}
          <PolarAngleAxis type="number" domain={[0, total]} tick={false} axisLine={false} />
          <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
          <PolarRadiusAxis tick={false} tickLine={false} axisLine={false}>
            <Label
              content={({ viewBox }) =>
                viewBox && "cx" in viewBox ? (
                  <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle">
                    <tspan x={viewBox.cx} y={(viewBox.cy ?? 0) - 18} className="fill-foreground text-2xl font-semibold">
                      {formatNumber(ballots)}
                    </tspan>
                    <tspan x={viewBox.cx} y={(viewBox.cy ?? 0) - 2} className="fill-muted-foreground text-xs">
                      ballots
                    </tspan>
                  </text>
                ) : null
              }
            />
          </PolarRadiusAxis>
          {slices.map((s) => (
            <RadialBar
              key={s.key}
              dataKey={s.key}
              stackId="split"
              cornerRadius={4}
              fill={`var(--color-${s.key})`}
              className="stroke-card stroke-2"
              isAnimationActive={false}
            />
          ))}
        </RadialBarChart>
      </ChartContainer>
      <p className="text-muted-foreground truncate text-center text-xs" title={title}>
        {title}
      </p>
      <ul className="grid gap-1 text-xs">
        {slices.map((s) => (
          <li key={s.key} className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full bg-[var(--swatch-light)] dark:bg-[var(--swatch-dark)]"
              style={swatch(s.theme)}
            />
            <span className="min-w-0 flex-1 truncate">{s.name}</span>
            <span className="text-muted-foreground tabular-nums">{formatNumber(s.votes)}</span>
            <span className="w-10 text-right font-medium tabular-nums">{Math.round((s.votes / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
