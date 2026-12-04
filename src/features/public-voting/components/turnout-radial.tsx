"use client";

import { useEffect, useState } from "react";
import { Label, PolarAngleAxis, PolarRadiusAxis, RadialBar, RadialBarChart } from "recharts";

import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import { formatNumber } from "@/lib/format";

const config = { value: { label: "Turnout", color: "var(--primary)" } } satisfies ChartConfig;

/**
 * Turnout on the public event page, as a shadcn "radial chart with text": the ballots cast written in the middle. Only
 * totals, never a choice's count (ADR 0013), and only when the organizer turned turnout on.
 *
 * - With the size of the voter list (`electorate`), the arc is the share of it that has voted.
 * - Without one, there is no whole to be a share of, so the arc shows how much of the voting time has passed instead,
 *   and the line under the ring says so in words. It is drawn after the page loads, so server and browser agree.
 */
export function TurnoutRadial({
  ballots,
  electorate = null,
  opensAt,
  closesAt,
  ended = false,
}: {
  ballots: number;
  electorate?: number | null;
  /** Voting has closed: the time ring is complete, and the words say so. */
  ended?: boolean;
  opensAt: string | null;
  closesAt: string | null;
}) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

  const ofList = electorate !== null && electorate > 0;
  let share: number | null = null;
  if (ofList) share = Math.min(1, ballots / electorate);
  else if (ended) share = 1;
  else if (opensAt && closesAt && now !== null) {
    const start = new Date(opensAt).getTime();
    const span = new Date(closesAt).getTime() - start;
    if (span > 0) share = Math.min(1, Math.max(0, (now - start) / span));
  }
  const percent = share === null ? null : Math.round(share * 100);
  const noun = `ballot${ballots === 1 ? "" : "s"}`;
  const caption = ofList
    ? `${percent}% of ${formatNumber(electorate)} voters on the list`
    : ended
      ? "Voting has ended"
      : percent !== null
        ? `${percent}% of the voting time has passed`
        : "Ballots cast so far";

  return (
    <figure className="flex items-center gap-4">
      <ChartContainer
        config={config}
        className="aspect-square size-24 shrink-0"
        role="img"
        aria-label={`${formatNumber(ballots)} ${noun} cast. ${caption}.`}
      >
        <RadialBarChart
          data={[{ name: "value", value: percent ?? 0, fill: "var(--color-value)" }]}
          startAngle={90}
          endAngle={-270}
          innerRadius="80%"
          outerRadius="100%"
        >
          <PolarAngleAxis type="number" domain={[0, 100]} tick={false} axisLine={false} />
          <RadialBar dataKey="value" background cornerRadius={20} isAnimationActive={false} />
          <PolarRadiusAxis tick={false} tickLine={false} axisLine={false}>
            <Label
              content={({ viewBox }) =>
                viewBox && "cx" in viewBox ? (
                  <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
                    <tspan
                      x={viewBox.cx}
                      y={(viewBox.cy ?? 0) - 4}
                      className="fill-foreground text-lg font-semibold tabular-nums"
                    >
                      {formatNumber(ballots)}
                    </tspan>
                    <tspan x={viewBox.cx} y={(viewBox.cy ?? 0) + 14} className="fill-muted-foreground text-[0.65rem]">
                      {noun}
                    </tspan>
                  </text>
                ) : null
              }
            />
          </PolarRadiusAxis>
        </RadialBarChart>
      </ChartContainer>
      <figcaption className="grid gap-0.5 text-sm" aria-hidden="true">
        <span className="font-semibold">Turnout</span>
        <span className="text-muted-foreground text-pretty">{caption}</span>
        <span className="text-muted-foreground text-xs">
          {ended ? "Totals only." : "Totals only. No choice's count is shown while voting."}
        </span>
      </figcaption>
    </figure>
  );
}
