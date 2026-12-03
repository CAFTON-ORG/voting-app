import type { Metadata } from "next";
import { Download } from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { ActivityTable } from "@/features/tenancy/components/activity-table";
import { listAuditPage } from "@/features/tenancy/repository/audit";
import { ACTIVITY_TABLE } from "@/features/tenancy/rules/table";
import { requireTenant } from "@/lib/auth/dal";
import { parseTableParams, searchParamsFromRecord } from "@/lib/table-params";

export const metadata: Metadata = { title: "Activity" };

export default async function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const access = await requireTenant("audit:read");
  const params = parseTableParams(searchParamsFromRecord(await searchParams), ACTIVITY_TABLE);
  const page = await listAuditPage(access, params);

  return (
    <>
      <PageHeader
        title="Activity"
        description="Who changed what, and when. Entries cannot be edited or removed."
        action={
          page.total > 0 ? (
            <Button
              variant="outline"
              render={
                <a href="/activity/export">
                  <Download aria-hidden="true" /> Download CSV
                </a>
              }
            />
          ) : undefined
        }
      />
      <ActivityTable page={page} />
    </>
  );
}
