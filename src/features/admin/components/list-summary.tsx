"use client";

import type { ReactNode } from "react";
import { Area, AreaChart, Pie, PieChart, PolarAngleAxis, RadialBar, RadialBarChart, XAxis } from "recharts";

import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { formatNumber } from "@/lib/format";

import { share, type GrowthDay } from "../rules/insights";
import { SERIES, seriesColor } from "./chart-palette";
import { Delta } from "./delta";
import { SliceLegend, type Slice } from "./ring-charts";

/** One cell of a list's summary: a label, a figure and its chart. */
function Cell({ label, value, children }: { label: string; value: ReactNode; children: ReactNode }) {
  return (
    <section className="bg-card flex min-w-0 flex-col gap-3 p-5">
      <div>
        <h2 className="text-muted-foreground text-sm font-medium">{label}</h2>
        <div className="font-display mt-1 text-2xl font-semibold tracking-tight tabular-nums">{value}</div>
      </div>
      {children}
    </section>
  );
}

/** A small donut beside its legend, for a split such as plans or memberships. */
function MiniDonut({ slices, label }: { slices: Slice[]; label: string }) {
  const config: ChartConfig = Object.fromEntries(
    slices.map((s, i) => [s.key, { label: s.label, theme: s.theme ?? seriesColor(i) }]),
  );
  const data = slices.filter((s) => s.value > 0).map((s) => ({ ...s, fill: `var(--color-${s.key})` }));
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
      <ChartContainer
        config={config}
        className="aspect-square size-20"
        role="img"
        aria-label={`${label}: ${slices.map((s) => `${s.label} ${s.value}`).join(", ")}`}
      >
        <PieChart>
          <ChartTooltip cursor={false} content={<ChartTooltipContent nameKey="key" hideLabel />} />
          <Pie
            data={data.length ? data : [{ key: "empty", value: 1, fill: "var(--muted)" }]}
            dataKey="value"
            nameKey="key"
            innerRadius="62%"
            outerRadius="100%"
            paddingAngle={data.length > 1 ? 3 : 0}
            cornerRadius={3}
            stroke="none"
            isAnimationActive={false}
          />
        </PieChart>
      </ChartContainer>
      <SliceLegend slices={slices} />
    </div>
  );
}

/** A share as a gauge (a half ring) with the percentage written under it. */
function Gauge({ value, max, label }: { value: number; max: number; label: string }) {
  const percent = share(value, max);
  return (
    <div className="grid gap-1">
      <ChartContainer
        config={{ share: { label, theme: SERIES[0] } }}
        className="aspect-[2/1] w-full max-w-44"
        role="img"
        aria-label={`${percent}% ${label}`}
      >
        <RadialBarChart
          data={[{ name: "share", value: percent, fill: "var(--color-share)" }]}
          startAngle={180}
          endAngle={0}
          cy="100%"
          innerRadius="150%"
          outerRadius="200%"
        >
          <PolarAngleAxis type="number" domain={[0, 100]} tick={false} axisLine={false} />
          <RadialBar dataKey="value" background cornerRadius={6} isAnimationActive={false} />
        </RadialBarChart>
      </ChartContainer>
      <p className="text-muted-foreground text-xs">
        <span className="text-foreground font-medium tabular-nums">{formatNumber(value)}</span> of{" "}
        <span className="tabular-nums">{formatNumber(max)}</span> {label}
      </p>
    </div>
  );
}

const dayLabel = new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", timeZone: "UTC" });

/** New sign-ups per day over the period, as a small area chart with a date on hover. One hue. */
function Trend({ data, dataKey, label }: { data: GrowthDay[]; dataKey: "organizations" | "users"; label: string }) {
  const config = { [dataKey]: { label, theme: SERIES[0] } } satisfies ChartConfig;
  const total = data.reduce((n, d) => n + d[dataKey], 0);
  return (
    <ChartContainer
      config={config}
      className="aspect-auto h-20 w-full"
      role="img"
      aria-label={`${label} per day: ${total} over ${data.length} days`}
    >
      <AreaChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
        <XAxis dataKey="day" hide />
        <ChartTooltip
          cursor={false}
          content={
            <ChartTooltipContent
              indicator="line"
              labelFormatter={(_, payload) => {
                const day = payload?.[0]?.payload?.day as string | undefined;
                return day ? dayLabel.format(new Date(`${day}T00:00:00Z`)) : "";
              }}
            />
          }
        />
        <Area
          dataKey={dataKey}
          type="monotone"
          stroke={`var(--color-${dataKey})`}
          strokeWidth={1.5}
          fill={`var(--color-${dataKey})`}
          fillOpacity={0.14}
          dot={false}
          isAnimationActive={false}
        />
      </AreaChart>
    </ChartContainer>
  );
}

function Strip({ label, children }: { label: string; children: ReactNode }) {
  return (
    // The gap shows the border color between cells, which draws the rules at every width.
    <div
      role="group"
      aria-label={label}
      className="bg-border shadow-card mb-6 grid gap-px overflow-hidden rounded-2xl md:grid-cols-3"
    >
      {children}
    </div>
  );
}

/** Above the organizations list: the plan mix, the share that is active, and new organizations per day. */
export function OrganizationsSummary({
  plans,
  organizations,
  active,
  growth,
  days,
}: {
  plans: Slice[];
  organizations: number;
  active: number;
  /** Twice `days` long, so the last `days` can be compared with the ones before. */
  growth: GrowthDay[];
  days: number;
}) {
  const recent = growth.slice(-days);
  const now = recent.reduce((n, d) => n + d.organizations, 0);
  const before = growth.slice(0, -days).reduce((n, d) => n + d.organizations, 0);
  return (
    <Strip label="Organizations at a glance">
      <Cell label="Plan mix" value={formatNumber(organizations)}>
        <MiniDonut slices={plans} label="Organizations by plan" />
      </Cell>
      <Cell label={`Active, ${days} days`} value={`${share(active, organizations)}%`}>
        <Gauge value={active} max={organizations} label="received a ballot" />
      </Cell>
      <Cell label={`New, ${days} days`} value={formatNumber(now)}>
        <Delta now={now} before={before} period={`the ${days} days before`} />
        <Trend data={recent} dataKey="organizations" label="New organizations" />
      </Cell>
    </Strip>
  );
}

/** Above the users list: how many belong to an organization, and new people per day. */
export function UsersSummary({
  users,
  inOrganization,
  growth,
  days,
}: {
  users: number;
  inOrganization: number;
  growth: GrowthDay[];
  days: number;
}) {
  const recent = growth.slice(-days);
  const now = recent.reduce((n, d) => n + d.users, 0);
  const before = growth.slice(0, -days).reduce((n, d) => n + d.users, 0);
  return (
    <Strip label="Users at a glance">
      <Cell label="Everyone" value={formatNumber(users)}>
        <MiniDonut
          label="Users by membership"
          slices={[
            { key: "member", label: "In an organization", value: inOrganization },
            { key: "voter", label: "No organization", value: Math.max(0, users - inOrganization) },
          ]}
        />
      </Cell>
      <Cell label="In an organization" value={`${share(inOrganization, users)}%`}>
        <Gauge value={inOrganization} max={users} label="joined or created one" />
      </Cell>
      <Cell label={`New, ${days} days`} value={formatNumber(now)}>
        <Delta now={now} before={before} period={`the ${days} days before`} />
        <Trend data={recent} dataKey="users" label="New people" />
      </Cell>
    </Strip>
  );
}
