import type { Metadata } from "next";
import Link from "next/link";
import { Download, FileText, Lock, Presentation } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { hasEnded } from "@/features/events/rules/state";
import { planAllows } from "@/features/plans/rules/features";
import { ResultsView } from "@/features/results/components/results-view";
import { getResults, listGroupTurnout } from "@/features/results/repository/results";
import { can } from "@/features/tenancy/rules/permissions";
import { AnnounceCard } from "@/features/voters/components/announce-card";
import { getMessageSummary } from "@/features/voters/repository/messages";
import { isMailConfigured } from "@/server/mailer";

import { loadEvent } from "../load";

export const metadata: Metadata = { title: "Results" };

export default async function EventResultsPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { access, event } = await loadEvent(params, "results:read");
  if (!hasEnded(event.state))
    return (
      <Card>
        <EmptyState
          icon={Lock}
          title="Results stay sealed while voting is open"
          description="The count appears here after voting closes. Showing it earlier could reveal how individual people voted."
        />
      </Card>
    );
  const results = await getResults(access, event.id);
  const listed = event.access === "list" || event.access === "code";
  const groups = listed && can(access.role, "reports:read") ? await listGroupTurnout(access, event.id) : [];

  const announce =
    event.state === "finalized" &&
    event.access === "list" &&
    event.resultsVisibility !== "private" &&
    !event.votersErasedAt &&
    can(access.role, "voters:write")
      ? await getMessageSummary(access, event.id)
      : null;

  return (
    <div className="grid items-start gap-6 xl:grid-cols-3">
      <div className="xl:col-span-2">{results && <ResultsView results={results} />}</div>
      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>{event.state === "finalized" ? "Final results" : "Not yet final"}</CardTitle>
            <CardDescription>
              {results?.ballots ?? 0} sealed ballot{results?.ballots === 1 ? "" : "s"}.
              {event.state === "closed" ? " Finalize to publish them and freeze the event." : ""}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2">
            {event.state === "finalized" && (
              <Button
                render={
                  <Link href={`/events/${event.id}/present`}>
                    <Presentation aria-hidden="true" /> Announce on screen
                  </Link>
                }
              />
            )}
            <Button
              variant={event.state === "finalized" ? "outline" : "default"}
              render={
                <Link href={`/events/${event.id}/record`}>
                  <FileText aria-hidden="true" /> Printable record
                </Link>
              }
            />
            {planAllows(access.organization.plan, "results_export") ? (
              <Button
                variant="outline"
                render={
                  <a href={`/reports/export?event=${event.id}`}>
                    <Download aria-hidden="true" /> Download CSV
                  </a>
                }
              />
            ) : (
              <p className="text-muted-foreground text-sm">CSV export is on the Starter plan.</p>
            )}
          </CardContent>
        </Card>
        {announce && (
          <AnnounceCard
            eventId={event.id}
            due={announce.toAnnounce}
            votersOnly={event.resultsVisibility === "voters"}
            configured={isMailConfigured()}
          />
        )}
        {groups.length > 1 && (
          <Card>
            <CardHeader>
              <CardTitle>Turnout by group</CardTitle>
              <CardDescription>Groups under five people are counted together.</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="grid gap-3 text-sm">
                {groups.map((g) => (
                  <li key={g.group} className="grid gap-1.5">
                    <div className="flex justify-between gap-3">
                      <span>{g.group}</span>
                      <span className="text-muted-foreground tabular-nums">
                        {g.voted} of {g.listed}
                      </span>
                    </div>
                    <div className="bg-muted h-1.5 overflow-hidden rounded-sm" aria-hidden="true">
                      <div
                        className="bg-primary h-full"
                        style={{ width: `${g.listed ? (g.voted / g.listed) * 100 : 0}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
