import { publicSiteUrl } from "@/lib/public-url";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, History } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { z } from "zod";

import { BackLink } from "@/components/shared/back-link";
import { DefinitionList } from "@/components/shared/definition-list";
import { Person } from "@/components/shared/person";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { OrganizationControls } from "@/features/admin/components/organization-controls";
import { getOrganization, listOrganizationActivity, listOrganizationMembers } from "@/features/admin/repository/admin";
import { PLANS } from "@/features/plans/rules/plans";
import { describeAudit } from "@/features/tenancy/rules/audit-labels";
import { formatDate, formatRelative } from "@/lib/format";

export const metadata: Metadata = { title: "Organization · Platform admin", robots: { index: false } };

const LIMIT_TEXT = (value: number | null) => (value === null ? "no limit" : String(value));

export default async function AdminOrganizationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const organization = await getOrganization(id);
  if (!organization) notFound();
  const [members, activity] = await Promise.all([listOrganizationMembers(id), listOrganizationActivity(id)]);
  const plan = PLANS[organization.plan];

  return (
    <>
      <BackLink href="/admin/organizations">All organizations</BackLink>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex flex-wrap items-center gap-2 text-xl font-semibold tracking-tight">
            {organization.name}
            <StatusBadge tone="neutral">{plan.label}</StatusBadge>
            {organization.suspendedAt && <StatusBadge tone="danger">Suspended</StatusBadge>}
          </h2>
          <p className="text-muted-foreground font-mono text-xs">/{organization.slug}</p>
        </div>
        <Button
          variant="outline"
          render={
            <Link href={publicSiteUrl(organization.slug)} target="_blank">
              Open website <ExternalLink aria-hidden="true" />
            </Link>
          }
        />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_24rem]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Team</CardTitle>
              <CardDescription>
                {members.length} {members.length === 1 ? "person has" : "people have"} access.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="divide-y">
                {members.map((m) => (
                  <li key={m.userId} className="flex items-center justify-between gap-3 py-2.5">
                    <Person
                      name={m.fullName ?? m.email}
                      email={m.email}
                      avatarUrl={m.avatarUrl}
                      size="lg"
                      secondary={m.fullName ? m.email : undefined}
                    />
                    <StatusBadge tone={m.role === "owner" ? "accent" : "neutral"} className="capitalize">
                      {m.role}
                    </StatusBadge>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent activity</CardTitle>
              <CardDescription>The organization&apos;s own log, newest first.</CardDescription>
            </CardHeader>
            <CardContent>
              {activity.length === 0 ? (
                <EmptyState
                  compact
                  icon={History}
                  title="Nothing recorded yet"
                  description="Activity for this organization appears here."
                />
              ) : (
                <ul className="divide-y text-sm">
                  {activity.map((a, i) => (
                    <li key={i} className="flex justify-between gap-3 py-2">
                      <span>{describeAudit(a.action)}</span>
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

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Manage</CardTitle>
            </CardHeader>
            <CardContent>
              <OrganizationControls
                organizationId={organization.id}
                name={organization.name}
                plan={organization.plan}
                suspended={Boolean(organization.suspendedAt)}
              />
              {organization.suspendedAt && (
                <p className="bg-destructive/10 text-destructive mt-4 rounded-lg px-3 py-2 text-sm">
                  Suspended {formatDate(organization.suspendedAt)}
                  {organization.suspendedReason ? `: ${organization.suspendedReason}` : ""}
                </p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent>
              <DefinitionList
                columns={1}
                items={[
                  { label: "Created", value: formatDate(organization.createdAt) },
                  { label: "Time zone", value: organization.timeZone },
                  { label: "Team", value: `${organization.members} of ${LIMIT_TEXT(plan.limits.members)}` },
                  { label: "Ballots this month", value: String(organization.ballotsThisMonth) },
                ]}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
