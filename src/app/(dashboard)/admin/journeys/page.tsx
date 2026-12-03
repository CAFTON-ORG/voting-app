import type { Metadata } from "next";

import { Funnel } from "@/components/shared/funnel";
import { SegmentedNav } from "@/components/shared/segmented-nav";
import { Sparkline } from "@/components/shared/sparkline";
import { StatStrip } from "@/components/shared/stat-strip";
import { TrendLabel } from "@/components/shared/stat-visuals";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  getDailyGrowth,
  getOrganizerFunnel,
  getSignupFunnel,
  getVoterFunnel,
  type JourneyDays,
  type OrganizerStep,
} from "@/features/admin/repository/admin";
import { formatNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Journeys", robots: { index: false } };

const PERIODS = [
  { id: "7", label: "7 days", days: 7 },
  { id: "30", label: "30 days", days: 30 },
  { id: "90", label: "90 days", days: 90 },
  { id: "all", label: "All time", days: null },
] as const;

const ORGANIZER_STEPS: Record<OrganizerStep["step"], string> = {
  created: "Created an organization",
  built: "Built an event",
  opened: "Opened voting",
  voted: "Received a ballot",
  finalized: "Finalized results",
  paid: "On a paid plan",
};

const percent = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : "—");

/**
 * Where people get to, and where they stop: organizers from sign-up to a paid plan, and voters from an event's page
 * to a cast ballot. Counts only, never who (voter steps are kept as daily totals per event).
 */
export default async function JourneysPage({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const { period: asked } = await searchParams;
  const period = PERIODS.find((p) => p.id === asked) ?? PERIODS[1];
  const days: JourneyDays = period.days;
  // The trend lines cover the period, and the same length before it for the comparison; all time shows 90 days.
  const span = days ?? 90;
  const [organizers, signups, voters, growth] = await Promise.all([
    getOrganizerFunnel(days),
    getSignupFunnel(days),
    getVoterFunnel(days),
    getDailyGrowth(span * 2),
  ]);
  const recent = growth.slice(span);
  const before = growth.slice(0, span);
  const sum = (rows: typeof growth, key: "organizations" | "users" | "ballots") => rows.reduce((n, r) => n + r[key], 0);
  const dayLabel = new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", timeZone: "UTC" });
  const line = (key: "organizations" | "users" | "ballots") =>
    recent.map((r) => ({ label: dayLabel.format(new Date(`${r.day}T00:00:00Z`)), value: r[key] }));
  const compare = `the ${span} days before`;

  return (
    <div className="grid gap-6">
      <SegmentedNav
        label="Period"
        scroll={false}
        items={PERIODS.map((p) => ({
          href: `/admin/journeys?period=${p.id}`,
          label: p.label,
          active: p.id === period.id,
        }))}
      />

      <StatStrip
        label={`Growth, last ${span} days`}
        items={[
          {
            label: "New organizations",
            value: formatNumber(sum(recent, "organizations")),
            trend: (
              <TrendLabel now={sum(recent, "organizations")} before={sum(before, "organizations")} period={compare} />
            ),
            visual: <Sparkline label="New organizations per day" data={line("organizations")} />,
          },
          {
            label: "New people",
            value: formatNumber(sum(recent, "users")),
            trend: <TrendLabel now={sum(recent, "users")} before={sum(before, "users")} period={compare} />,
            visual: <Sparkline label="New people per day" data={line("users")} />,
          },
          {
            label: "Ballots cast",
            value: formatNumber(sum(recent, "ballots")),
            trend: <TrendLabel now={sum(recent, "ballots")} before={sum(before, "ballots")} period={compare} />,
            visual: <Sparkline label="Ballots per day" data={line("ballots")} unit=" ballots" />,
          },
        ]}
      />

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Organizer journey</CardTitle>
            <CardDescription>
              Organizations created {days ? `in the last ${days} days` : "so far"}, and how far each got. A step counts
              only those that passed every step before it.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Funnel
              unit="organizations"
              steps={organizers.map((s) => ({ label: ORGANIZER_STEPS[s.step], value: s.organizations }))}
            />
          </CardContent>
        </Card>

        <div className="grid content-start gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Sign-up</CardTitle>
              <CardDescription>
                People who signed in for the first time {days ? `in the last ${days} days` : "so far"}, and how many
                joined or created an organization. Voters who only vote are counted here too.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Funnel
                unit="people"
                steps={[
                  { label: "Signed in for the first time", value: signups.signedUp },
                  { label: "In an organization", value: signups.joined },
                ]}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Voter journey</CardTitle>
              <CardDescription>
                Times an event&apos;s page and its ballot were opened, and ballots cast. Page and ballot openings are
                counted from 4 December 2026, as daily totals per event, never per person.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Funnel
                unit=""
                steps={[
                  { label: "Event page opened", value: voters.total.pageViews },
                  { label: "Ballot opened", value: voters.total.ballotViews },
                  { label: "Ballot cast", value: voters.total.ballots },
                ]}
              />
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Busiest events</CardTitle>
          <CardDescription>
            Events with the most page openings in the period, and how many of those became ballots.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {voters.events.length === 0 ? (
            <p className="text-muted-foreground text-sm">No event has been opened or voted in during this period.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Event</TableHead>
                  <TableHead className="text-right">Page opened</TableHead>
                  <TableHead className="text-right">Ballot opened</TableHead>
                  <TableHead className="text-right">Ballots</TableHead>
                  <TableHead className="text-right">Page to ballot</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {voters.events.map((e) => (
                  <TableRow key={e.eventId}>
                    <TableCell>
                      <span className="grid">
                        <span className="font-medium">{e.eventName}</span>
                        <span className="text-muted-foreground text-xs">{e.organizationName}</span>
                      </span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(e.pageViews)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(e.ballotViews)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(e.ballots)}</TableCell>
                    <TableCell className="text-right tabular-nums">{percent(e.ballots, e.pageViews)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
