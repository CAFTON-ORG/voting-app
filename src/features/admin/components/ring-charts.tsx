"use client";

import { Label, Pie, PieChart, PolarAngleAxis, PolarRadiusAxis, RadialBar, RadialBarChart } from "recharts";

import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { formatNumber } from "@/lib/format";

import { share } from "../rules/insights";
import { seriesColor, SERIES, type Theme } from "./chart-palette";

export interface Slice {
  key: string;
  label: string;
  value: number;
  /** A color for a status meaning; otherwise the palette color in order. */
  theme?: Theme;
}

const configOf = (slices: Slice[]): ChartConfig =>
  Object.fromEntries(slices.map((s, i) => [s.key, { label: s.label, theme: s.theme ?? seriesColor(i) }]));

const describe = (slices: Slice[]) => slices.map((s) => `${s.label} ${s.value}`).join(", ");

/** Every slice named with its number and share, so the color is never the only signal. */
export function SliceLegend({ slices }: { slices: Slice[] }) {
  const total = slices.reduce((n, s) => n + s.value, 0);
  return (
    <ul className="grid gap-2 text-sm">
      {slices.map((s, i) => {
        const theme = s.theme ?? seriesColor(i);
        return (
          <li key={s.key} className="flex items-center gap-2">
            {/* The same light and dark colors as the chart: one swatch per theme. */}
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-[3px] dark:hidden"
              style={{ background: theme.light }}
            />
            <span
              aria-hidden="true"
              className="hidden size-2.5 shrink-0 rounded-[3px] dark:block"
              style={{ background: theme.dark }}
            />
            <span className="min-w-0 flex-1 truncate">{s.label}</span>
            <span className="font-medium tabular-nums">{formatNumber(s.value)}</span>
            <span className="text-muted-foreground w-10 text-right text-xs tabular-nums">{share(s.value, total)}%</span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * A whole split into parts as a half ring of stacked arcs (the shadcn stacked radial chart), with the total in the
 * middle and a legend naming each part with its number.
 */
export function StackedRadial({ slices, centerLabel }: { slices: Slice[]; centerLabel: string }) {
  const total = slices.reduce((n, s) => n + s.value, 0);
  const row = Object.fromEntries(slices.map((s) => [s.key, s.value]));
  return (
    <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <ChartContainer
        config={configOf(slices)}
        className="mx-auto aspect-[2/1] w-full max-w-64"
        role="img"
        aria-label={`${centerLabel}: ${formatNumber(total)} in all. ${describe(slices)}`}
      >
        <RadialBarChart data={[row]} endAngle={180} innerRadius="120%" outerRadius="190%" cy="100%">
          <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
          <PolarRadiusAxis tick={false} tickLine={false} axisLine={false}>
            <Label
              content={({ viewBox }) => {
                if (!viewBox || !("cx" in viewBox) || !("cy" in viewBox)) return null;
                const { cx = 0, cy = 0 } = viewBox;
                return (
                  <text x={cx} y={cy} textAnchor="middle">
                    <tspan x={cx} y={cy - 22} className="fill-foreground text-2xl font-semibold">
                      {formatNumber(total)}
                    </tspan>
                    <tspan x={cx} y={cy - 4} className="fill-muted-foreground text-xs">
                      {centerLabel}
                    </tspan>
                  </text>
                );
              }}
            />
          </PolarRadiusAxis>
          {slices.map((s) => (
            <RadialBar
              key={s.key}
              dataKey={s.key}
              stackId="a"
              cornerRadius={4}
              fill={`var(--color-${s.key})`}
              className="stroke-card stroke-2"
              isAnimationActive={false}
            />
          ))}
        </RadialBarChart>
      </ChartContainer>
      <SliceLegend slices={slices} />
    </div>
  );
}

/** A whole split into parts as a donut with each share written beside its slice and the total in the middle. */
export function Donut({ slices, centerLabel }: { slices: Slice[]; centerLabel: string }) {
  const total = slices.reduce((n, s) => n + s.value, 0);
  const data = slices.filter((s) => s.value > 0).map((s) => ({ ...s, fill: `var(--color-${s.key})` }));
  return (
    <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <ChartContainer
        config={configOf(slices)}
        className="mx-auto aspect-square w-full max-w-52"
        role="img"
        aria-label={`${centerLabel}: ${formatNumber(total)} in all. ${describe(slices)}`}
      >
        <PieChart>
          <ChartTooltip cursor={false} content={<ChartTooltipContent nameKey="key" hideLabel />} />
          <Pie
            data={total > 0 ? data : [{ key: "empty", label: "None", value: 1, fill: "var(--muted)" }]}
            dataKey="value"
            nameKey="key"
            innerRadius="58%"
            outerRadius="80%"
            paddingAngle={total > 0 && data.length > 1 ? 2 : 0}
            cornerRadius={4}
            stroke="none"
            isAnimationActive={false}
            // The legend beside the donut names every share; labels around it would be clipped in a small card.
            label={false}
          >
            <Label
              content={({ viewBox }) => {
                if (!viewBox || !("cx" in viewBox) || !("cy" in viewBox)) return null;
                const { cx = 0, cy = 0 } = viewBox;
                return (
                  <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle">
                    <tspan x={cx} y={cy - 6} className="fill-foreground text-2xl font-semibold">
                      {formatNumber(total)}
                    </tspan>
                    <tspan x={cx} y={cy + 14} className="fill-muted-foreground text-xs">
                      {centerLabel}
                    </tspan>
                  </text>
                );
              }}
            />
          </Pie>
        </PieChart>
      </ChartContainer>
      <SliceLegend slices={slices} />
    </div>
  );
}

/**
 * One share of a whole as a full ring (the shadcn radial chart with text): the arc is the share, its percentage in
 * the middle, and the two counts beside it in words. One hue.
 */
export function ConversionRadial({
  part,
  whole,
  label,
  partLabel,
  wholeLabel,
}: {
  part: number;
  whole: number;
  label: string;
  partLabel: string;
  wholeLabel: string;
}) {
  const percent = share(part, whole);
  const config = { share: { label, theme: SERIES[0] } } satisfies ChartConfig;
  return (
    <div className="grid items-center gap-4 sm:grid-cols-[auto_minmax(0,1fr)]">
      <ChartContainer
        config={config}
        className="mx-auto aspect-square w-44"
        role="img"
        aria-label={`${percent}% ${label}: ${formatNumber(part)} of ${formatNumber(whole)}`}
      >
        <RadialBarChart
          data={[{ name: "share", value: percent, fill: "var(--color-share)" }]}
          startAngle={90}
          endAngle={-270}
          innerRadius="76%"
          outerRadius="100%"
        >
          <PolarAngleAxis type="number" domain={[0, 100]} tick={false} axisLine={false} />
          <RadialBar dataKey="value" background cornerRadius={10} isAnimationActive={false} />
          <PolarRadiusAxis tick={false} tickLine={false} axisLine={false}>
            <Label
              content={({ viewBox }) => {
                if (!viewBox || !("cx" in viewBox) || !("cy" in viewBox)) return null;
                const { cx = 0, cy = 0 } = viewBox;
                return (
                  <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle">
                    <tspan x={cx} y={cy - 6} className="fill-foreground text-3xl font-semibold">
                      {percent}%
                    </tspan>
                    <tspan x={cx} y={cy + 18} className="fill-muted-foreground text-xs">
                      {label}
                    </tspan>
                  </text>
                );
              }}
            />
          </PolarRadiusAxis>
        </RadialBarChart>
      </ChartContainer>
      <dl className="grid gap-3 text-sm">
        <div>
          <dt className="text-muted-foreground text-xs">{wholeLabel}</dt>
          <dd className="font-display text-xl font-semibold tabular-nums">{formatNumber(whole)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">{partLabel}</dt>
          <dd className="font-display text-xl font-semibold tabular-nums">{formatNumber(part)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Did not go on</dt>
          <dd className="font-display text-xl font-semibold tabular-nums">{formatNumber(Math.max(0, whole - part))}</dd>
        </div>
      </dl>
    </div>
  );
}
