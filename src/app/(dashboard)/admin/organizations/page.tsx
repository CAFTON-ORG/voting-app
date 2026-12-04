import type { Metadata } from "next";

import { OrganizationsSummary } from "@/features/admin/components/list-summary";
import { AdminOrganizationsTable } from "@/features/admin/components/admin-tables";
import {
  getActiveOrganizations,
  getDailyGrowth,
  getPlatformStats,
  listOrganizationsPage,
} from "@/features/admin/repository/admin";
import { ADMIN_ORGANIZATIONS_TABLE } from "@/features/admin/rules/table";
import { PLAN_IDS, PLANS } from "@/features/plans/rules/plans";
import { parseTableParams, searchParamsFromRecord } from "@/lib/table-params";

export const metadata: Metadata = { title: "Organizations · Platform admin", robots: { index: false } };

const DAYS = 30;

export default async function AdminOrganizationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = parseTableParams(searchParamsFromRecord(await searchParams), ADMIN_ORGANIZATIONS_TABLE);
  const [page, stats, active, growth] = await Promise.all([
    listOrganizationsPage(params),
    getPlatformStats(),
    getActiveOrganizations(DAYS),
    getDailyGrowth(DAYS * 2),
  ]);
  return (
    <>
      <OrganizationsSummary
        organizations={stats.organizations}
        active={active.current}
        growth={growth}
        days={DAYS}
        plans={PLAN_IDS.map((id) => ({ key: id, label: PLANS[id].label, value: stats.plans[id] }))}
      />
      <AdminOrganizationsTable page={page} />
    </>
  );
}
