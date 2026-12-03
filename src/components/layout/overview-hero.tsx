import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";

import { StatStrip } from "@/components/shared/stat-strip";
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
  action,
}: {
  name: string;
  /** The organization's public page: where voters find every open vote. */
  siteUrl: string;
  stats: { openEvents: number; upcomingEvents: number; ballotsThisMonth: number; voters: number };
  /** The page's main button, when this member may use it. */
  action?: ReactNode;
}) {
  const items = [
    {
      label: "Voting now",
      value: formatNumber(stats.openEvents),
      hint: stats.openEvents > 0 ? "Open or paused" : "Nothing open",
      href: "/events",
    },
    {
      label: "Coming up",
      value: formatNumber(stats.upcomingEvents),
      hint: "Drafts and scheduled",
      href: "/events",
    },
    {
      label: "Ballots this month",
      value: formatNumber(stats.ballotsThisMonth),
      hint: "Across every event",
      href: "/reports",
    },
    {
      label: "Listed voters",
      value: formatNumber(stats.voters),
      hint: "On your voter lists",
      href: "/voters",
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
