import type { Metadata } from "next";
import Link from "next/link";
import { Building2, ChevronRight, History } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { Person } from "@/components/shared/person";
import { StatusBadge } from "@/components/shared/status-badge";
import { UserAvatar } from "@/components/shared/user-avatar";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { STATUS_FILL } from "@/features/admin/components/chart-palette";
import { GrowthAreaChart } from "@/features/admin/components/growth-area-chart";
import { KpiTiles } from "@/features/admin/components/kpi-tiles";
import { Donut, StackedRadial } from "@/features/admin/components/ring-charts";
import {
  getActiveOrganizations,
  getDailyGrowth,
  getPlatformStats,
  listAttention,
  listOrganizationsPage,
  listPlatformAudit,
} from "@/features/admin/repository/admin";
import { periodTotals, runningTotal } from "@/features/admin/rules/insights";
import { ADMIN_ORGANIZATIONS_TABLE } from "@/features/admin/rules/table";
import { PLAN_IDS, PLANS } from "@/features/plans/rules/plans";
import { formatDate, formatNumber, formatRelative } from "@/lib/format";
import { parseTableParams } from "@/lib/table-params";

export const metadata: Metadata = { title: "Platform admin", robots: { index: false } };

const ACTION: Record<string, { label: string; tone: "info" | "danger" | "success" }> = {
  "plan.changed": { label: "Plan changed", tone: "info" },
  "organization.suspended": { label: "Suspended", tone: "danger" },
  "organization.unsuspended": { label: "Suspension lifted", tone: "success" },
};

/** The headline figures compare the last 30 days with the 30 before; the growth chart can show up to 90. */
const PERIOD = 30;

export default async function AdminOverviewPage() {
  const recentParams = parseTableParams(new URLSearchParams({ pageSize: "5" }), ADMIN_ORGANIZATIONS_TABLE);
  const [stats, recent, audit, attention, growth, active] = await Promise.all([
    getPlatformStats(),
    listOrganizationsPage(recentParams),
    listPlatformAudit(6),
    listAttention(),
    getDailyGrowth(180),
    getActiveOrganizations(PERIOD),
  ]);
  const before = `the ${PERIOD} days before`;
  const organizations = periodTotals(growth, "organizations", PERIOD);
  const users = periodTotals(growth, "users", PERIOD);
  const ballots = periodTotals(growth, "ballots", PERIOD);
  const quiet = Math.max(0, stats.organizations - active.current - stats.suspended);
  const attentionRows = [
    ...attention.suspended.map((b) => ({
      org: b,
      tone: "danger" as const,
      status: "Suspended",
      note: b.suspendedReason ?? "No reason given",
    })),
    ...attention.quiet.map((b) => ({
      org: b,
      tone: "warning" as const,
      status: "Quiet",
      note: `Joined ${formatDate(b.createdAt)}, no ballot this month`,
    })),
  ];

  return (
    <div className="grid gap-6">
      <KpiTiles
        label="The platform in figures"
        items={[
          {
            label: "Organizations",
            value: formatNumber(stats.organizations),
            href: "/admin/organizations",
            delta: { ...organizations, period: before },
            hint: `${formatNumber(organizations.now)} new in ${PERIOD} days${stats.suspended ? ` · ${stats.suspended} suspended` : ""}`,
            spark: {
              label: "Organizations, running total",
              values: runningTotal(growth, "organizations", stats.organizations, PERIOD),
            },
          },
          {
            label: "Users",
            value: formatNumber(stats.users),
            href: "/admin/users",
            delta: { ...users, period: before },
            hint: `${formatNumber(users.now)} new in ${PERIOD} days`,
            spark: { label: "Users, running total", values: runningTotal(growth, "users", stats.users, PERIOD) },
          },
          {
            label: `Ballots, ${PERIOD} days`,
            value: formatNumber(ballots.now),
            delta: { ...ballots, period: before },
            hint: "Across every organization",
            spark: { label: "Ballots per day", values: growth.slice(-PERIOD).map((d) => d.ballots) },
          },
          {
            label: "Active organizations",
            value: formatNumber(active.current),
            delta: { now: active.current, before: active.previous, period: before },
            hint: `Received a ballot in ${PERIOD} days`,
            ring: { value: active.current, max: stats.organizations, label: "of organizations active" },
          },
        ]}
      />

      <GrowthAreaChart data={growth} />

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Plans</CardTitle>
            <CardDescription>How many organizations are on each plan.</CardDescription>
          </CardHeader>
          <CardContent>
            <StackedRadial
              centerLabel="organizations"
              slices={PLAN_IDS.map((id) => ({ key: id, label: PLANS[id].label, value: stats.plans[id] }))}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Active and quiet</CardTitle>
            <CardDescription>
              Organizations that received a ballot in the last {PERIOD} days, and the rest.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Donut
              centerLabel="organizations"
              slices={[
                { key: "active", label: "Active", value: active.current, theme: STATUS_FILL.success },
                { key: "quiet", label: "Quiet", value: quiet, theme: STATUS_FILL.neutral },
                { key: "suspended", label: "Suspended", value: stats.suspended, theme: STATUS_FILL.danger },
              ]}
            />
          </CardContent>
        </Card>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Needs a look</CardTitle>
            <CardDescription>
              Suspended organizations, and ones older than two weeks with no ballot this month.
            </CardDescription>
            <CardAction>
              <span className="text-muted-foreground text-sm tabular-nums">{attentionRows.length}</span>
            </CardAction>
          </CardHeader>
          <CardContent>
            {attentionRows.length === 0 ? (
              <EmptyState
                compact
                icon={Building2}
                title="Nothing needs a look"
                description="Suspended and quiet organizations appear here."
              />
            ) : (
              <ul className="-mx-2 grid gap-0.5">
                {attentionRows.map(({ org, tone, status, note }) => (
                  <li key={org.id}>
                    <Link
                      href={`/admin/organizations/${org.id}`}
                      className="hover:bg-muted/60 focus-visible:ring-ring group flex items-center gap-3 rounded-lg px-2 py-2.5 outline-none focus-visible:ring-2"
                    >
                      <UserAvatar name={org.name} src={org.logoUrl} size="lg" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{org.name}</span>
                        <span className="text-muted-foreground block truncate text-xs">{note}</span>
                      </span>
                      <StatusBadge tone={tone}>{status}</StatusBadge>
                      <ChevronRight
                        className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Newest organizations</CardTitle>
            <CardDescription>The last five to sign up.</CardDescription>
            <CardAction>
              <Button variant="ghost" size="sm" render={<Link href="/admin/organizations">View all</Link>} />
            </CardAction>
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
              <ul className="-mx-2 grid gap-0.5">
                {recent.items.map((b) => (
                  <li key={b.id}>
                    <Link
                      href={`/admin/organizations/${b.id}`}
                      className="hover:bg-muted/60 focus-visible:ring-ring group flex items-center gap-3 rounded-lg px-2 py-2.5 outline-none focus-visible:ring-2"
                    >
                      <UserAvatar name={b.name} src={b.logoUrl} size="lg" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{b.name}</span>
                        <span className="text-muted-foreground block truncate text-xs">
                          Joined {formatDate(b.createdAt)} · {b.members} on team
                        </span>
                      </span>
                      <StatusBadge tone={b.plan === "free" ? "neutral" : "info"}>{PLANS[b.plan].label}</StatusBadge>
                      <ChevronRight
                        className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent admin actions</CardTitle>
          <CardDescription>Plan changes and suspensions, with who did them.</CardDescription>
          <CardAction>
            <Button variant="ghost" size="sm" render={<Link href="/admin/activity">View all</Link>} />
          </CardAction>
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
            <ol className="grid">
              {audit.map((a, i) => {
                const action = ACTION[a.action];
                return (
                  <li key={i} className="relative flex gap-3 pb-4 last:pb-0">
                    {/* A timeline: a hairline joins each action to the next. */}
                    {i < audit.length - 1 && (
                      <span aria-hidden="true" className="bg-border absolute top-8 bottom-0 left-4 w-px" />
                    )}
                    <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <Person
                        name={a.adminName ?? a.adminEmail}
                        avatarUrl={a.adminAvatarUrl}
                        secondary={[a.organizationName, formatRelative(a.createdAt)].filter(Boolean).join(" · ")}
                        className="min-w-0 text-sm font-medium"
                      />
                      <StatusBadge tone={action?.tone ?? "neutral"}>{action?.label ?? a.action}</StatusBadge>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
