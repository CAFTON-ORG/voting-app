import type { Metadata } from "next";

import { SegmentedNav } from "@/components/shared/segmented-nav";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BusiestEvents } from "@/features/admin/components/busiest-events";
import { FunnelChart } from "@/features/admin/components/funnel-chart";
import { KpiTiles } from "@/features/admin/components/kpi-tiles";
import { ConversionRadial } from "@/features/admin/components/ring-charts";
import {
  getDailyGrowth,
  getOrganizerFunnel,
  getSignupFunnel,
  getVoterFunnel,
  type JourneyDays,
  type OrganizerStep,
} from "@/features/admin/repository/admin";
import { periodTotals } from "@/features/admin/rules/insights";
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
  const compare = `the ${span} days before`;
  const tile = (key: "organizations" | "users" | "ballots", label: string) => {
    const totals = periodTotals(growth, key, span);
    return {
      label,
      value: formatNumber(totals.now),
      delta: { ...totals, period: compare },
      spark: { label: `${label} per day`, values: growth.slice(-span).map((d) => d[key]) },
    };
  };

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

      <KpiTiles
        label={`Growth, last ${span} days`}
        items={[
          tile("organizations", "New organizations"),
          tile("users", "New people"),
          tile("ballots", "Ballots cast"),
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
            <FunnelChart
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
              <ConversionRadial
                part={signups.joined}
                whole={signups.signedUp}
                label="joined"
                wholeLabel="Signed in for the first time"
                partLabel="In an organization"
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
              <FunnelChart
                unit="openings"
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
            Events with the most page openings in the period, each with its own small funnel and the share of page
            openings that became ballots.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <BusiestEvents events={voters.events} />
        </CardContent>
      </Card>
    </div>
  );
}
