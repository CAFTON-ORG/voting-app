"use client";

import { PolarAngleAxis, RadialBar, RadialBarChart } from "recharts";

import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import { cn } from "@/lib/utils";

const config = { done: { label: "Answered", color: "var(--primary)" } } satisfies ChartConfig;

/**
 * How far through the ballot a voter is: a small radial ring with the count in it, and beside it one segment per
 * question (up to twelve; past that the ring says it alone). The words in `role="status"` carry the meaning, so the
 * drawing is hidden from screen readers.
 */
export function BallotProgress({
  done,
}: {
  /** One entry per question, in order: answered or not. */ done: boolean[];
}) {
  const total = done.length;
  const answered = done.filter(Boolean).length;
  const percent = total > 0 ? Math.round((answered / total) * 100) : 0;
  const complete = total > 0 && answered === total;
  return (
    <div className="flex min-w-0 items-center gap-3">
      <ChartContainer config={config} className="aspect-square size-11 shrink-0" aria-hidden="true">
        <RadialBarChart
          data={[{ name: "done", value: percent, fill: "var(--color-done)" }]}
          startAngle={90}
          endAngle={-270}
          innerRadius="74%"
          outerRadius="100%"
        >
          <PolarAngleAxis type="number" domain={[0, 100]} tick={false} axisLine={false} />
          <RadialBar dataKey="value" background cornerRadius={12} isAnimationActive={false} />
          <text
            x="50%"
            y="50%"
            textAnchor="middle"
            dominantBaseline="middle"
            className="fill-foreground text-xs font-semibold tabular-nums"
          >
            {answered}
          </text>
        </RadialBarChart>
      </ChartContainer>
      <div className="grid min-w-0 gap-1.5">
        <span role="status" className="text-sm">
          {complete ? (
            <span className="font-semibold">All {total} answered</span>
          ) : (
            <>
              <span className="font-semibold tabular-nums">{answered}</span> of{" "}
              <span className="tabular-nums">{total}</span> answered
            </>
          )}
        </span>
        {total > 1 && total <= 12 && (
          <span className="flex gap-1" aria-hidden="true">
            {done.map((yes, index) => (
              <span
                key={index}
                className={cn("h-1 w-4 rounded-full transition-colors sm:w-6", yes ? "bg-primary" : "bg-foreground/10")}
              />
            ))}
          </span>
        )}
      </div>
    </div>
  );
}
