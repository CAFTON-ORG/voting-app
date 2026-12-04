import type { Metadata } from "next";
import { CalendarRange, ChartColumn, Inbox, Percent } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { RankedBars } from "@/components/shared/ranked-bars";
import { Sparkline } from "@/components/shared/sparkline";
import { StatStrip } from "@/components/shared/stat-strip";
import { Ring, SegmentBar } from "@/components/shared/stat-visuals";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { EventState } from "@/features/events/types/core";
import { planAllows } from "@/features/plans/rules/features";
import { TurnoutTable } from "@/features/results/components/turnout-table";
import { listTurnout } from "@/features/results/repository/results";
import { requireTenant } from "@/lib/auth/dal";
import { formatNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Reports" };

export default async function ReportsPage() {
  const access = await requireTenant("reports:read");
  const rows = await listTurnout(access);
  const ballots = rows.reduce((n, r) => n + r.ballots, 0);
  const listed = rows.filter((r) => r.listed > 0);
  const rate = listed.length
    ? Math.round((listed.reduce((n, r) => n + r.ballots, 0) / listed.reduce((n, r) => n + r.listed, 0)) * 100)
    : null;
  const canExport = planAllows(access.organization.plan, "results_export");

  return (
    <>
      <PageHeader title="Reports" description="Turnout and results for every event that is not a draft." />
      <StatStrip
        label="Across these events"
        className="mb-6"
        items={[
          {
            label: "Events",
            icon: CalendarRange,
            value: formatNumber(rows.length),
            visual: (
              <SegmentBar
                label="Events by stage"
                segments={[
                  {
                    label: "open",
                    value: rows.filter((r) => r.state === "open" || r.state === "paused").length,
                    tone: "success",
                  },
                  { label: "scheduled", value: rows.filter((r) => r.state === "scheduled").length, tone: "info" },
                  { label: "counting", value: rows.filter((r) => r.state === "closed").length, tone: "accent" },
                  { label: "final", value: rows.filter((r) => r.state === "finalized").length, tone: "final" },
                ]}
              />
            ),
          },
          {
            label: "Ballots cast",
            icon: Inbox,
            value: formatNumber(ballots),
            // Ballots per event, oldest event first, so a growing turnout shows as a rising line.
            visual:
              rows.length > 1 ? (
                <Sparkline
                  label="Ballots per event, oldest first"
                  unit={" ballots"}
                  data={[...rows].reverse().map((r) => ({ label: r.name, value: r.ballots }))}
                />
              ) : undefined,
          },
          {
            label: "Turnout of listed voters",
            icon: Percent,
            value: rate === null ? "—" : `${rate}%`,
            hint: rate === null ? "No event has a voter list yet" : "Across events with a voter list",
            visual:
              rate === null ? undefined : (
                <Ring
                  label="listed voters have voted"
                  value={listed.reduce((n, r) => n + r.ballots, 0)}
                  max={listed.reduce((n, r) => n + r.listed, 0)}
                />
              ),
          },
        ]}
      />
      {rows.length > 1 && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Ballots by event</CardTitle>
            <CardDescription>Every event that is not a draft, most ballots first.</CardDescription>
          </CardHeader>
          <CardContent>
            <RankedBars
              label="Ballots"
              data={[...rows]
                .sort((x, y) => y.ballots - x.ballots)
                .slice(0, 12)
                .map((r) => ({ name: r.name, value: r.ballots }))}
            />
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Turnout by event</CardTitle>
          <CardDescription>Results open from an event once its voting has closed.</CardDescription>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <EmptyState compact icon={ChartColumn} title="Nothing to report yet" description="Open voting first." />
          ) : (
            <TurnoutTable
              canExport={canExport}
              rows={rows.map((row) => ({ ...row, state: row.state as EventState }))}
            />
          )}
        </CardContent>
      </Card>
    </>
  );
}
