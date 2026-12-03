import type { Metadata } from "next";
import Link from "next/link";
import { Building2, History } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";

import { StatStrip } from "@/components/shared/stat-strip";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  getPlatformStats,
  listAttention,
  listOrganizationsPage,
  listPlatformAudit,
} from "@/features/admin/repository/admin";
import { Person } from "@/components/shared/person";
import { UserAvatar } from "@/components/shared/user-avatar";
import { ADMIN_ORGANIZATIONS_TABLE } from "@/features/admin/rules/table";
import { PLAN_IDS, PLANS } from "@/features/plans/rules/plans";
import { formatDate, formatNumber, formatRelative } from "@/lib/format";
import { parseTableParams } from "@/lib/table-params";

export const metadata: Metadata = { title: "Platform admin", robots: { index: false } };

const ACTION: Record<string, string> = {
  "plan.changed": "Plan changed",
  "organization.suspended": "Organization suspended",
  "organization.unsuspended": "Suspension lifted",
};

export default async function AdminOverviewPage() {
  const recentParams = parseTableParams(new URLSearchParams({ pageSize: "5" }), ADMIN_ORGANIZATIONS_TABLE);
  const [stats, recent, audit, attention] = await Promise.all([
    getPlatformStats(),
    listOrganizationsPage(recentParams),
    listPlatformAudit(6),
    listAttention(),
  ]);

  return (
    <div className="grid gap-6">
      <StatStrip
        label="The platform in figures"
        items={[
          {
            label: "Organizations",
            value: formatNumber(stats.organizations),
            href: "/admin/organizations",
            hint: `${stats.newOrganizations7d} new this week${stats.suspended ? ` · ${stats.suspended} suspended` : ""}`,
          },
          {
            label: "Users",
            value: formatNumber(stats.users),
            href: "/admin/users",
            hint: `${stats.newUsers7d} new this week`,
          },
          { label: "Ballots, 30 days", value: formatNumber(stats.ballots30d), hint: "Across every organization" },
          {
            label: "Active organizations",
            value: formatNumber(stats.activeOrganizations30d),
            hint: "Received a ballot in 30 days",
          },
        ]}
      />

      {(attention.suspended.length > 0 || attention.quiet.length > 0) && (
        <Card>
          <CardHeader>
            <CardTitle>Needs a look</CardTitle>
            <CardDescription>
              Suspended organizations, and ones that signed up more than two weeks ago and have not received a ballot
              this month.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6 md:grid-cols-2">
            {[
              {
                title: "Suspended",
                items: attention.suspended,
                note: (b: (typeof attention.suspended)[number]) => b.suspendedReason ?? "No reason given",
              },
              {
                title: "Quiet",
                items: attention.quiet,
                note: (b: (typeof attention.suspended)[number]) => `Joined ${formatDate(b.createdAt)}`,
              },
            ]
              .filter((group) => group.items.length > 0)
              .map((group) => (
                <div key={group.title}>
                  <h3 className="text-muted-foreground mb-2 text-xs font-medium tracking-wide uppercase">
                    {group.title}
                  </h3>
                  <ul className="divide-y">
                    {group.items.map((b) => (
                      <li key={b.id}>
                        <Link
                          href={`/admin/organizations/${b.id}`}
                          className="flex items-center gap-3 py-2.5 hover:underline"
                        >
                          <UserAvatar name={b.name} src={b.logoUrl} />
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium">{b.name}</span>
                            <span className="text-muted-foreground block truncate text-xs">{group.note(b)}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
          </CardContent>
        </Card>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Plans</CardTitle>
            <CardDescription>How many organizations are on each plan.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-3">
              {PLAN_IDS.map((id) => {
                const count = stats.plans[id];
                const share = stats.organizations ? Math.round((count / stats.organizations) * 100) : 0;
                return (
                  <li key={id} className="grid gap-1.5">
                    <div className="flex items-baseline justify-between text-sm">
                      <span>{PLANS[id].label}</span>
                      <span className="tabular-nums">
                        {count} <span className="text-muted-foreground">({share}%)</span>
                      </span>
                    </div>
                    <div
                      className="bg-muted h-1.5 overflow-hidden rounded-full"
                      role="progressbar"
                      aria-label={PLANS[id].label}
                      aria-valuenow={count}
                      aria-valuemin={0}
                      aria-valuemax={stats.organizations || 1}
                    >
                      <div className="bg-primary h-full" style={{ width: `${share}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Newest organizations</CardTitle>
            <CardDescription>The last five to sign up.</CardDescription>
          </CardHeader>
          <CardContent>
            {recent.items.length === 0 ? (
              <EmptyState
                compact
                icon={Building2}
                title="No organizations yet"
                description="New sign-ups appear here."
              />
            ) : (
              <ul className="divide-y">
                {recent.items.map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <Link href={`/admin/organizations/${b.id}`} className="min-w-0 hover:underline">
                      <span className="block truncate font-medium">{b.name}</span>
                      <span className="text-muted-foreground text-xs">
                        {PLANS[b.plan].label} · {formatDate(b.createdAt)}
                      </span>
                    </Link>
                    <span className="text-muted-foreground text-xs tabular-nums">{b.members} on team</span>
                  </li>
                ))}
              </ul>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="mt-2"
              render={<Link href="/admin/organizations">All organizations</Link>}
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent admin actions</CardTitle>
          <CardDescription>Plan changes and suspensions, with who did them.</CardDescription>
        </CardHeader>
        <CardContent>
          {audit.length === 0 ? (
            <EmptyState
              compact
              icon={History}
              title="No admin actions yet"
              description="Changes made by the platform team show up here."
            />
          ) : (
            <ul className="divide-y text-sm">
              {audit.map((a, i) => (
                <li key={i} className="flex flex-wrap justify-between gap-2 py-2.5">
                  <span>
                    <span className="font-medium">{ACTION[a.action] ?? a.action}</span>
                    {a.organizationName && <> · {a.organizationName}</>}
                    <Person
                      name={a.adminName ?? a.adminEmail}
                      avatarUrl={a.adminAvatarUrl}
                      size="xs"
                      className="text-muted-foreground mt-1 text-xs"
                    />
                  </span>
                  <time dateTime={a.createdAt.toISOString()} className="text-muted-foreground text-xs">
                    {formatRelative(a.createdAt)}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
