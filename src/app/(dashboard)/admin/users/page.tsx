import type { Metadata } from "next";

import { AdminUsersTable } from "@/features/admin/components/admin-tables";
import { listUsersPage } from "@/features/admin/repository/admin";
import { ADMIN_USERS_TABLE } from "@/features/admin/rules/table";
import { parseTableParams, searchParamsFromRecord } from "@/lib/table-params";

export const metadata: Metadata = { title: "Users · Platform admin", robots: { index: false } };

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = parseTableParams(searchParamsFromRecord(await searchParams), ADMIN_USERS_TABLE);
  return (
    <>
      <AdminUsersTable page={await listUsersPage(params)} />
      <p className="text-muted-foreground mt-3 text-xs">
        Shows people who have used the app. Someone who only created a sign-in and never opened it is in Supabase
        Authentication, not here.
      </p>
    </>
  );
}
