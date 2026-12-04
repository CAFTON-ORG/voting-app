import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ReceiptResults } from "@/features/public-voting/components/receipt-results";
import { BallotsLine, ResultsOverview } from "@/features/public-voting/components/results-overview";
import { PublicShell } from "@/features/public-voting/components/public-shell";
import { getPublicEvent, getVoterStanding } from "@/features/public-voting/repository/public";
import { ResultsView } from "@/features/results/components/results-view";
import { getPublishedResults } from "@/features/results/repository/results";
import { getCurrentUser } from "@/lib/auth/dal";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Results" };

export default async function PublicResultsPage({ params }: { params: Promise<{ slug: string }> }) {
  const event = await getPublicEvent((await params).slug);
  if (!event) notFound();

  // Published only when final. "People who voted" is proven by the signed-in account that voted or, where voting was
  // by access code and there is no account, by the receipt that ballot was given.
  const forVoters = event.state === "finalized" && event.resultsVisibility === "voters";
  const byReceipt = forVoters && event.access === "code";
  let allowed = event.state === "finalized" && event.resultsVisibility === "public";
  if (forVoters && !byReceipt) {
    const user = await getCurrentUser();
    allowed = user ? (await getVoterStanding(event, user)).voted : false;
  }
  const results = allowed ? await getPublishedResults(event.organizationId, event.id) : null;
  const next = `/vote/${event.slug}/results`;

  return (
    <PublicShell organization={event.organization} theme={event.page.theme}>
      <div className="mx-auto grid max-w-3xl gap-6 px-4 py-8 sm:px-6">
        <div className="grid gap-1">
          <p className="text-primary text-xs font-semibold tracking-[0.14em] uppercase">
            {results ? "Final results" : "Results"}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{event.name}</h1>
          {results && (
            <p className="text-muted-foreground">
              <BallotsLine ballots={results.ballots} />.
            </p>
          )}
        </div>
        {results ? (
          <>
            <ResultsOverview results={results} />
            <ResultsView results={results} />
          </>
        ) : byReceipt ? (
          <ReceiptResults slug={event.slug} />
        ) : (
          <Card>
            <EmptyState
              icon={Lock}
              title="Results are not available"
              description={
                event.state !== "finalized"
                  ? "The organizer has not published final results yet."
                  : forVoters
                    ? "Only people who voted can see them. Sign in with the account you voted with."
                    : "The organizer has not made these results public."
              }
              action={
                forVoters ? (
                  <Button render={<Link href={`/sign-in?${new URLSearchParams({ next }).toString()}`}>Sign in</Link>} />
                ) : (
                  <Button variant="outline" render={<Link href={`/vote/${event.slug}`}>Back to the event</Link>} />
                )
              }
            />
          </Card>
        )}
      </div>
    </PublicShell>
  );
}
