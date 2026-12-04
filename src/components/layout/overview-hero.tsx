import type { ReactNode } from "react";
import { CalendarClock, ExternalLink, Inbox, UsersRound, Vote } from "lucide-react";

import { Sparkline } from "@/components/shared/sparkline";
import { StatStrip } from "@/components/shared/stat-strip";
import { Ring, SegmentBar, TrendLabel } from "@/components/shared/stat-visuals";
import type { EventState } from "@/features/events/types/core";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/format";

/**
 * The top of the dashboard overview: the organization's name, what can be done from here, and four figures in one
 * ruled strip. Each figure is a link to the list behind it.
 */
export function OverviewHero({
  name,
  siteUrl,
  stats,
  daily,
  previousBallots,
  byState,
  nextOpening,
  action,
}: {
  name: string;
  /** The organization's public page: where voters find every open vote. */
  siteUrl: string;
  stats: { openEvents: number; upcomingEvents: number; ballotsThisMonth: number; voters: number; listedVoted: number };
  /** Ballots per day for the last 14 days, oldest first, and the total of the 14 days before. */
  daily: { day: string; ballots: number }[];
  previousBallots: number;
  /** Events by stage. */
  byState: Partial<Record<EventState, number>>;
  /** When the next scheduled event opens, as words ("Opens Dec 23"), if one is set. */
  nextOpening?: string;
  /** The page's main button, when this member may use it. */
  action?: ReactNode;
}) {
  const recent = daily.reduce((n, d) => n + d.ballots, 0);
  const dayLabel = new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", timeZone: "UTC" });
  const items = [
    {
      label: "Voting now",
      icon: Vote,
      value: formatNumber(stats.openEvents),
      hint: stats.openEvents > 0 ? "Open or paused" : "Nothing open",
      href: "/events",
      visual: (
        <SegmentBar
          label="Events by stage"
          segments={[
            { label: "open", value: (byState.open ?? 0) + (byState.paused ?? 0), tone: "success" },
            { label: "scheduled", value: byState.scheduled ?? 0, tone: "info" },
            { label: "draft", value: byState.draft ?? 0, tone: "neutral" },
            { label: "counting", value: byState.closed ?? 0, tone: "accent" },
            { label: "final", value: byState.finalized ?? 0, tone: "final" },
          ]}
        />
      ),
    },
    {
      label: "Coming up",
      icon: CalendarClock,
      value: formatNumber(stats.upcomingEvents),
      hint: nextOpening ?? "Drafts and scheduled",
      href: "/events",
    },
    {
      // The figure, its trend and its line all cover the same two weeks, so they never disagree.
      label: "Ballots, last 14 days",
      icon: Inbox,
      value: formatNumber(recent),
      hint: `Across every event; ${formatNumber(stats.ballotsThisMonth)} this month`,
      href: "/reports",
      trend: <TrendLabel now={recent} before={previousBallots} period="the 14 days before" />,
      visual: (
        <Sparkline
          label="Ballots per day, last 14 days"
          unit={" ballots"}
          data={daily.map((d) => ({ label: dayLabel.format(new Date(`${d.day}T00:00:00Z`)), value: d.ballots }))}
        />
      ),
    },
    {
      label: "Listed voters",
      icon: UsersRound,
      value: formatNumber(stats.voters),
      hint: "On your voter lists",
      href: "/voters",
      visual:
        stats.voters > 0 ? (
          <Ring label="listed voters have voted" value={stats.listedVoted} max={stats.voters} />
        ) : undefined,
    },
  ];

  return (
    <section aria-label="Today" className="grid gap-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-3xl text-balance">{name}</h1>
          <p className="text-muted-foreground mt-1 text-base">How your voting is going today.</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button
            variant="outline"
            render={
              <a href={siteUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink aria-hidden="true" /> View website
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            }
          />
          {action}
        </div>
      </div>
      <StatStrip label="Today in figures" items={items} />
    </section>
  );
}
