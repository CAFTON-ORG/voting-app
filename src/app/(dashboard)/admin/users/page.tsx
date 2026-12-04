import type { Metadata } from "next";

import { UsersSummary } from "@/features/admin/components/list-summary";
import { AdminUsersTable } from "@/features/admin/components/admin-tables";
import { getDailyGrowth, getSignupFunnel, listUsersPage } from "@/features/admin/repository/admin";
import { ADMIN_USERS_TABLE } from "@/features/admin/rules/table";
import { parseTableParams, searchParamsFromRecord } from "@/lib/table-params";

export const metadata: Metadata = { title: "Users · Platform admin", robots: { index: false } };

const DAYS = 30;

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = parseTableParams(searchParamsFromRecord(await searchParams), ADMIN_USERS_TABLE);
  // All-time sign-ups are everyone who has used the app, and how many of them belong to an organization.
  const [page, everyone, growth] = await Promise.all([
    listUsersPage(params),
    getSignupFunnel(null),
    getDailyGrowth(DAYS * 2),
  ]);
  return (
    <>
      <UsersSummary users={everyone.signedUp} inOrganization={everyone.joined} growth={growth} days={DAYS} />
      <AdminUsersTable page={page} />
      <p className="text-muted-foreground mt-3 text-xs">
        Shows people who have used the app. Someone who only created a sign-in and never opened it is in Supabase
        Authentication, not here.
      </p>
    </>
  );
}
