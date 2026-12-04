"use client";

import { AtSign, Clock, Inbox, UsersRound } from "lucide-react";

import { Bar, BarChart, Cell, XAxis } from "recharts";

import { RankedBars } from "@/components/shared/ranked-bars";
import { StatStrip } from "@/components/shared/stat-strip";
import { Ring } from "@/components/shared/stat-visuals";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { formatNumber } from "@/lib/format";

import type { VoterInsights as Insights } from "../repository/voters";

/** One series each, so one hue: the text ink. The busiest hour is set apart by its depth, and named in words. */
const config: ChartConfig = {
  voters: { label: "Voters", color: "var(--foreground)" },
  ballots: { label: "Ballots", color: "var(--foreground)" },
};

const hourLabel = (hour: number) =>
  hour === 0 ? "12 AM" : hour < 12 ? `${hour} AM` : hour === 12 ? "12 PM" : `${hour - 12} PM`;

/**
 * Turnout across the organization at a glance: who voted, from which email domains, in which events, and at what time
 * of day. Counts only; never a person's choices or exact time.
 */
export function VoterInsights({ insights }: { insights: Insights }) {
  if (insights.ballots === 0) return null;
  const topDomain = insights.byDomain[0];
  const domainTotal = insights.byDomain.reduce((n, d) => n + d.voters, 0);
  const peak = insights.byHour.reduce((best, h) => (h.ballots > best.ballots ? h : best), insights.byHour[0]);
  const hours = insights.byHour.map((h) => ({ ...h, label: hourLabel(h.hour) }));

  return (
    <div className="mb-6 grid gap-4">
      <StatStrip
        label="Turnout in figures"
        items={[
          {
            label: "People who voted",
            icon: UsersRound,
            value: formatNumber(insights.people),
            hint: "Across every event",
          },
          {
            label: "Ballots cast",
            icon: Inbox,
            value: formatNumber(insights.ballots),
            hint:
              insights.ballots > insights.people
                ? `${formatNumber(insights.ballots - insights.people)} from people who voted in more than one event`
                : "One per person",
          },
          ...(topDomain
            ? [
                {
                  label: "Largest email domain",
                  icon: AtSign,
                  value: `@${topDomain.domain}`,
                  hint: `${formatNumber(topDomain.voters)} voters`,
                  visual: <Ring label="voters with an address" value={topDomain.voters} max={domainTotal} />,
                },
              ]
            : []),
          {
            label: "Busiest hour",
            icon: Clock,
            value: hourLabel(peak.hour),
            hint: `${formatNumber(peak.ballots)} ballots in that hour`,
          },
        ]}
      />

      <div className="grid gap-4 xl:grid-cols-3">
        {insights.byDomain.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>By email domain</CardTitle>
              <CardDescription>Where your voters&apos; addresses come from.</CardDescription>
            </CardHeader>
            <CardContent>
              <RankedBars
                label="Voters"
                data={insights.byDomain.map((d) => ({
                  name: d.domain === "other" ? "Other" : `@${d.domain}`,
                  value: d.voters,
                }))}
              />
            </CardContent>
          </Card>
        )}
        <Card>
          <CardHeader>
            <CardTitle>By event</CardTitle>
            <CardDescription>Ballots cast in each event.</CardDescription>
          </CardHeader>
          <CardContent>
            <RankedBars label="Ballots" data={insights.byEvent.map((e) => ({ name: e.name, value: e.ballots }))} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Time of day</CardTitle>
            <CardDescription>
              When people vote. Busiest: {hourLabel(peak.hour)}, {formatNumber(peak.ballots)} ballots.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={config} className="aspect-auto h-40 w-full">
              <BarChart data={hours} margin={{ left: 0, right: 0, top: 4, bottom: 0 }} accessibilityLayer>
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  interval={5}
                  tick={{ fontSize: 11 }}
                  padding={{ left: 14, right: 14 }}
                />
                <ChartTooltip cursor={false} content={<ChartTooltipContent hideIndicator />} />
                <Bar dataKey="ballots" radius={[3, 3, 0, 0]} isAnimationActive={false}>
                  {hours.map((h) => (
                    <Cell key={h.hour} fill="var(--color-ballots)" fillOpacity={h.hour === peak.hour ? 0.9 : 0.3} />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
