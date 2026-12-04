import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { EventsGallery } from "@/features/events/components/events-gallery";
import { listBallotActivity, listEventsPage } from "@/features/events/repository/events";
import { EVENTS_TABLE } from "@/features/events/rules/table";
import { can } from "@/features/tenancy/rules/permissions";
import { requireTenant } from "@/lib/auth/dal";
import { parseTableParams, searchParamsFromRecord } from "@/lib/table-params";

export const metadata: Metadata = { title: "Events" };

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const access = await requireTenant("events:read");
  const params = parseTableParams(searchParamsFromRecord(await searchParams), EVENTS_TABLE);
  const page = await listEventsPage(access, params);
  const activity = await listBallotActivity(
    access,
    page.items.filter((e) => e.ballots > 0).map((e) => e.id),
    access.organization.timeZone,
  );
  const canCreate = can(access.role, "events:write");

  return (
    <>
      <PageHeader
        title="Events"
        description="Elections, awards, resolutions and polls."
        action={canCreate ? <Button render={<Link href="/events/new">New event</Link>} /> : undefined}
      />
      <EventsGallery page={page} timeZone={access.organization.timeZone} canCreate={canCreate} activity={activity} />
    </>
  );
}
