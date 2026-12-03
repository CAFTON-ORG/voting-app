import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/page-header";
import { SegmentedNav } from "@/components/shared/segmented-nav";
import { listEventNames } from "@/features/events/repository/events";
import { TurnoutTable } from "@/features/voters/components/turnout-table";
import { VoterInsights } from "@/features/voters/components/voter-insights";
import { VotersTable } from "@/features/voters/components/voters-table";
import { getVoterInsights, listTurnoutPage, listVotersPage } from "@/features/voters/repository/voters";
import { TURNOUT_TABLE, VOTERS_TABLE } from "@/features/voters/rules/table";
import { requireTenant } from "@/lib/auth/dal";
import { parseTableParams, searchParamsFromRecord } from "@/lib/table-params";

export const metadata: Metadata = { title: "Voters" };

/**
 * Two views of the people behind the ballots: voter lists (invited addresses and access codes), and who voted in events
 * that have no list (open to any account or to email domains). Opens on whichever has people when the other is empty.
 */
export default async function VotersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const access = await requireTenant("voters:read");
  const query = await searchParams;
  const search = searchParamsFromRecord(query);
  const [lists, turnout, events, insights] = await Promise.all([
    listVotersPage(access, parseTableParams(search, VOTERS_TABLE)),
    listTurnoutPage(access, parseTableParams(search, TURNOUT_TABLE)),
    listEventNames(access),
    getVoterInsights(access, access.organization.timeZone),
  ]);
  const asked = query.view === "voted" || query.view === "lists" ? query.view : null;
  const view = asked ?? (lists.total === 0 && turnout.total > 0 ? "voted" : "lists");
  const tabs = [
    { id: "lists", label: "Voter lists", count: lists.total },
    { id: "voted", label: "Who voted", count: turnout.total },
  ] as const;

  return (
    <>
      <PageHeader
        title="Voters"
        description="Who may vote from your voter lists, and who voted in events open to any account or email domain."
      />
      <VoterInsights insights={insights} />
      <div className="mb-4">
        <SegmentedNav
          label="Voter views"
          items={tabs.map((tab) => ({
            href: `/voters?view=${tab.id}`,
            label: tab.label,
            count: tab.count,
            active: view === tab.id,
          }))}
        />
      </div>
      {view === "voted" ? (
        <TurnoutTable page={turnout} events={events} />
      ) : (
        <VotersTable page={lists} events={events} />
      )}
    </>
  );
}
