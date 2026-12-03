import type { Metadata } from "next";

import { AdminOrganizationsTable } from "@/features/admin/components/admin-tables";
import { listOrganizationsPage } from "@/features/admin/repository/admin";
import { ADMIN_ORGANIZATIONS_TABLE } from "@/features/admin/rules/table";
import { parseTableParams, searchParamsFromRecord } from "@/lib/table-params";

export const metadata: Metadata = { title: "Organizations · Platform admin", robots: { index: false } };

export default async function AdminOrganizationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = parseTableParams(searchParamsFromRecord(await searchParams), ADMIN_ORGANIZATIONS_TABLE);
  return <AdminOrganizationsTable page={await listOrganizationsPage(params)} />;
}
