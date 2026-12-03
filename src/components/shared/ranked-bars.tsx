"use client";

import { Bar, BarChart, XAxis, YAxis } from "recharts";

import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

/** One series, so one hue: the text ink. */
const config: ChartConfig = { value: { label: "Count", color: "var(--foreground)" } };

/**
 * A ranked list as horizontal bars: each name on the left of its bar, its count at the end, a tooltip on hover. Sized
 * by the number of rows. For "which has the most" questions where the names matter more than an axis.
 */
export function RankedBars({ data, label }: { data: { name: string; value: number }[]; label: string }) {
  return (
    <ChartContainer
      config={{ value: { ...config.value, label } }}
      className="aspect-auto w-full"
      style={{ height: `${Math.max(2, data.length) * 2.5}rem` }}
    >
      <BarChart data={data} layout="vertical" margin={{ left: 0, right: 40, top: 0, bottom: 0 }} accessibilityLayer>
        <YAxis
          dataKey="name"
          type="category"
          width={132}
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 12 }}
          tickFormatter={(value: string) => (value.length > 22 ? `${value.slice(0, 21)}…` : value)}
        />
        <XAxis type="number" hide />
        <ChartTooltip cursor={false} content={<ChartTooltipContent hideIndicator />} />
        <Bar
          dataKey="value"
          fill="var(--color-value)"
          fillOpacity={0.85}
          radius={4}
          barSize={14}
          isAnimationActive={false}
          label={{ position: "right", fontSize: 12, className: "fill-muted-foreground tabular-nums" }}
        />
      </BarChart>
    </ChartContainer>
  );
}
