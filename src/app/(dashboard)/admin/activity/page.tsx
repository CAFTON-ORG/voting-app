import type { Metadata } from "next";

import { AdminActivityTable } from "@/features/admin/components/admin-activity-table";
import { listAuditPage } from "@/features/admin/repository/admin";
import { ADMIN_ACTIVITY_TABLE } from "@/features/admin/rules/table";
import { parseTableParams, searchParamsFromRecord } from "@/lib/table-params";

export const metadata: Metadata = { title: "Activity · Platform admin", robots: { index: false } };

export default async function AdminActivityPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = parseTableParams(searchParamsFromRecord(await searchParams), ADMIN_ACTIVITY_TABLE);
  return <AdminActivityTable page={await listAuditPage(params)} />;
}
