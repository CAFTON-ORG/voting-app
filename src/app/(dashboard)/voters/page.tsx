import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/page-header";
import { listEventNames } from "@/features/events/repository/events";
import { VotersTable } from "@/features/voters/components/voters-table";
import { listVotersPage } from "@/features/voters/repository/voters";
import { VOTERS_TABLE } from "@/features/voters/rules/table";
import { requireTenant } from "@/lib/auth/dal";
import { parseTableParams, searchParamsFromRecord } from "@/lib/table-params";

export const metadata: Metadata = { title: "Voters" };

export default async function VotersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const access = await requireTenant("voters:read");
  const params = parseTableParams(searchParamsFromRecord(await searchParams), VOTERS_TABLE);
  const [page, events] = await Promise.all([listVotersPage(access, params), listEventNames(access)]);
  return (
    <>
      <PageHeader title="Voters" description="Everyone on a voter list. Add voters from an event's Voters section." />
      <VotersTable page={page} events={events} />
    </>
  );
}
