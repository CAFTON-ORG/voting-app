import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BackLink } from "@/components/shared/back-link";
import { PrintButton } from "@/components/shared/print-button";
import { siteConfig } from "@/config/site";
import { getEvent } from "@/features/events/repository/events";
import { hasEnded } from "@/features/events/rules/state";
import { ResultsRecord } from "@/features/results/components/results-record";
import { getElectionRecord, getResults } from "@/features/results/repository/results";
import { requireTenant } from "@/lib/auth/dal";
import { idSchema } from "@/lib/input";

export const metadata: Metadata = { title: "Record of results", robots: { index: false } };

/** A page made to be printed and signed: no dashboard around it. */
export default async function RecordPage({ params }: { params: Promise<{ eventId: string }> }) {
  const access = await requireTenant("results:read");
  const { eventId } = await params;
  const event = idSchema.safeParse(eventId).success ? await getEvent(access, eventId) : null;
  if (!event || !hasEnded(event.state)) notFound();
  const results = await getResults(access, event.id);
  if (!results) notFound();
  const record = await getElectionRecord(access, event.id);

  return (
    <main id="main" className="mx-auto w-full max-w-3xl px-5 py-8 print:max-w-none print:p-0">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <BackLink href={`/events/${event.id}/results`}>Results</BackLink>
        <PrintButton />
      </div>
      <ResultsRecord
        organizationName={access.organization.name}
        timeZone={access.organization.timeZone}
        event={event}
        results={results}
        record={record}
        producedBy={siteConfig.name}
        producedAt={new Date()}
      />
    </main>
  );
}
