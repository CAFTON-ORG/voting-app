"use client";

import { Crown, Scale } from "lucide-react";
import { Cell, Label, Pie, PieChart } from "recharts";

import { Logo } from "@/components/shared/logo";
import { Ring } from "@/components/shared/stat-visuals";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { formatNumber } from "@/lib/format";

/**
 * The categorical series colors, light and dark, from the chart palette checked for color-vision deficiency (blue,
 * orange, aqua, yellow, magenta), then a neutral for everything else. Fixed order, never cycled: a sixth choice and
 * beyond fold into "Other". In light mode some sit under 3:1 against white, so every slice is also named, with its
 * numbers, in the legend beside the chart.
 */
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

export interface InsightOption {
  id: string;
  name: string;
  votes: number;
  share: number;
  winner: boolean;
  photo: string | null;
}

/**
 * The story of one question at a glance, above its full list: who leads and by how much, how the votes split among the
 * top choices, and a few numbers about the field. The list below stays the complete, accessible record.
 */
export function ContestInsights({
  options,
  answered,
  tie,
}: {
  /** In order of votes, most first. */
  options: InsightOption[];
  answered: number;
  /** Level at the top: no one is crowned. */
  tie: boolean;
}) {
  const [first, second] = options;
  if (!first || answered === 0) return null;

  const top = options.slice(0, SERIES.length).filter((o) => o.votes > 0);
  const rest = options.slice(top.length).reduce((n, o) => n + o.votes, 0);
  const slices = [
    ...top.map((o, i) => ({
      key: `s${i}`,
      name: o.name,
      votes: o.votes,
      share: o.share,
      theme: SERIES[i] as { light: string; dark: string },
    })),
    ...(rest > 0
      ? [
          {
            key: "other",
            theme: OTHER,
            name: `Other (${options.length - top.length})`,
            votes: rest,
            share: Math.round((rest / answered) * 1000) / 10,
          },
        ]
      : []),
  ];
  const config: ChartConfig = Object.fromEntries(
    slices.map((s, i) => [s.key, { label: s.name, theme: s.key === "other" ? OTHER : SERIES[i] }]),
  );
  const margin = second ? first.votes - second.votes : first.votes;
  const withVotes = options.filter((o) => o.votes > 0).length;
  const topThree = options.slice(0, 3).reduce((n, o) => n + o.votes, 0);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      {/* Who leads, and by how much. */}
      <div className="bg-muted/50 @container relative flex gap-4 overflow-hidden rounded-xl p-3">
        {/* The photo runs the card's full height, so a tall row never leaves it floating in empty space. */}
        <span className="bg-muted relative aspect-[4/5] w-20 shrink-0 self-center overflow-hidden rounded-lg @md:aspect-auto @md:w-32 @md:self-stretch">
          {first.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={first.photo}
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute inset-0 size-full object-cover"
            />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center">
              <Logo aria-hidden="true" className="text-foreground/25 h-10 w-auto" />
            </span>
          )}
        </span>
        <div className="grid min-w-0 content-center gap-2 py-1 pr-1">
          <p className="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold tracking-[0.12em] uppercase">
            {tie ? (
              <Scale className="size-3.5" aria-hidden="true" />
            ) : (
              <Crown className="size-3.5" aria-hidden="true" />
            )}
            {tie ? "Tied at the top" : first.winner ? "Winner" : "Leading"}
          </p>
          <p className="font-display truncate text-xl font-semibold @md:text-2xl">{first.name}</p>
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-2xl font-semibold tracking-tight tabular-nums @md:text-3xl">{first.share}%</span>
            <span className="text-muted-foreground text-sm whitespace-nowrap tabular-nums">
              {formatNumber(first.votes)} votes
            </span>
          </p>
          {second && !tie && (
            <p className="text-muted-foreground grid text-sm">
              <span className="whitespace-nowrap">
                <span className="text-foreground font-medium tabular-nums">+{formatNumber(margin)} votes</span> ahead of
              </span>
              <span className="truncate" title={second.name}>
                {second.name}
              </span>
            </p>
          )}
        </div>
      </div>

      {/* How the votes split: the top five and the rest. */}
      <div className="@container min-w-0 rounded-xl border p-4">
        <div className="grid items-center gap-4 @[22rem]:grid-cols-[8.5rem_minmax(0,1fr)]">
          <ChartContainer config={config} className="mx-auto aspect-square w-34">
            <PieChart accessibilityLayer>
              <ChartTooltip content={<ChartTooltipContent hideLabel nameKey="key" />} />
              <Pie
                data={slices}
                dataKey="votes"
                nameKey="key"
                innerRadius={44}
                outerRadius={66}
                paddingAngle={2}
                strokeWidth={0}
                isAnimationActive={false}
              >
                {slices.map((s) => (
                  <Cell key={s.key} fill={`var(--color-${s.key})`} />
                ))}
                <Label
                  content={({ viewBox }) =>
                    viewBox && "cx" in viewBox ? (
                      <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
                        <tspan x={viewBox.cx} y={viewBox.cy} className="fill-foreground text-xl font-semibold">
                          {formatNumber(answered)}
                        </tspan>
                        <tspan x={viewBox.cx} y={(viewBox.cy ?? 0) + 18} className="fill-muted-foreground text-xs">
                          ballots
                        </tspan>
                      </text>
                    ) : null
                  }
                />
              </Pie>
            </PieChart>
          </ChartContainer>
          <ul className="grid min-w-0 gap-1.5 text-sm">
            {slices.map((s) => (
              <li key={s.key} className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 rounded-full bg-[var(--swatch-light)] dark:bg-[var(--swatch-dark)]"
                  style={swatch(s.theme)}
                />
                <span className="min-w-0 flex-1 truncate">{s.name}</span>
                <span className="text-muted-foreground shrink-0 tabular-nums">{formatNumber(s.votes)}</span>
                <span className="w-12 shrink-0 text-right font-medium tabular-nums">{s.share}%</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* A few numbers about the field: shares as rings, the margin as a figure. */}
      <dl className="grid gap-2 sm:grid-cols-3 lg:col-span-2">
        <div className="rounded-lg border px-3 py-2.5">
          <dt className="text-muted-foreground mb-2 text-xs">Choices with votes</dt>
          <dd>
            <Ring label="choices got votes" value={withVotes} max={options.length} size={40} />
          </dd>
        </div>
        <div className="rounded-lg border px-3 py-2.5">
          <dt className="text-muted-foreground mb-2 text-xs">Top three&apos;s share</dt>
          <dd>
            <Ring label="ballots" value={topThree} max={answered} size={40} />
          </dd>
        </div>
        <div className="rounded-lg border px-3 py-2.5">
          <dt className="text-muted-foreground text-xs">Winning margin</dt>
          <dd className="mt-1 text-xl font-semibold tabular-nums">{tie ? "Tied" : `${formatNumber(margin)} votes`}</dd>
          {!tie && second && (
            <dd className="text-muted-foreground text-xs tabular-nums">
              {Math.round((first.share - second.share) * 10) / 10} points ahead
            </dd>
          )}
        </div>
      </dl>
    </div>
  );
}
