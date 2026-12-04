import { MailPlus, ShieldCheck, UsersRound } from "lucide-react";
import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/page-header";
import { StatStrip } from "@/components/shared/stat-strip";
import { Ring, SegmentBar } from "@/components/shared/stat-visuals";
import { PLANS } from "@/features/plans/rules/plans";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TeamManager } from "@/features/tenancy/components/team-manager";
import { listOpenInvitations } from "@/features/tenancy/repository/invitations";
import { listMembers } from "@/features/tenancy/repository/memberships";
import { can, permissionsFor } from "@/features/tenancy/rules/permissions";
import { requireTenant } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Members" };

const ROLE_HELP = {
  owner: "Everything, including settings, reopening and finalizing results.",
  manager: "Runs events, voters and the website, and manages officers and auditors. Cannot reopen or finalize.",
  officer: "Builds ballots, manages voters, and opens and closes voting.",
  auditor: "Reads results, reports and the activity log. Changes nothing and sees no voter names.",
} as const;

export default async function TeamPage() {
  const access = await requireTenant();
  const canManage = can(access.role, "members:manage");
  const [members, invitations] = await Promise.all([
    listMembers(access),
    canManage ? listOpenInvitations(access) : Promise.resolve([]),
  ]);

  const limit = PLANS[access.organization.plan].limits.members;
  const expired = invitations.filter((i) => i.expired).length;
  const waiting = invitations.length - expired;

  return (
    <>
      <PageHeader title="Members" description="Everyone with access to this organization." />
      <StatStrip
        label="Your team in figures"
        className="mb-6"
        items={[
          {
            label: "People with access",
            icon: UsersRound,
            value: String(members.length),
            hint: limit === null ? "No limit on your plan" : `Your plan allows ${limit}`,
            tone: limit !== null && members.length >= limit ? "warning" : "neutral",
            visual: limit !== null ? <Ring label="seats on your plan" value={members.length} max={limit} /> : undefined,
          },
          {
            label: "Owners and managers",
            icon: ShieldCheck,
            value: String(members.filter((m) => m.role === "owner" || m.role === "manager").length),
            hint: "Can manage members and events",
            visual: (
              <SegmentBar
                label="Members by role"
                segments={[
                  { label: "owner", value: members.filter((m) => m.role === "owner").length, tone: "final" },
                  { label: "manager", value: members.filter((m) => m.role === "manager").length, tone: "info" },
                  { label: "officer", value: members.filter((m) => m.role === "officer").length, tone: "success" },
                  { label: "auditor", value: members.filter((m) => m.role === "auditor").length, tone: "neutral" },
                ]}
              />
            ),
          },
          ...(canManage
            ? [
                {
                  label: "Waiting to join",
                  icon: MailPlus,
                  value: String(waiting),
                  hint: expired > 0 ? `${expired} expired: send again` : "No expired invitations",
                  tone: expired > 0 ? ("warning" as const) : ("neutral" as const),
                },
              ]
            : []),
        ]}
      />
      <TeamManager
        actorRole={canManage ? access.role : "auditor"}
        userId={access.userId}
        members={members.map((member) => ({
          membershipId: member.membershipId,
          userId: member.userId,
          name: member.fullName ?? member.email,
          email: member.email,
          secondary: member.fullName ? member.email : undefined,
          avatarUrl: member.avatarUrl,
          role: member.role,
        }))}
        invitations={invitations.map((invitation) => ({
          ...invitation,
          expiresAt: invitation.expiresAt.toISOString(),
        }))}
      >
        <Card>
          <CardHeader>
            <CardTitle>What each role can do</CardTitle>
            <CardDescription>
              You are {access.role === "owner" ? "the owner" : `signed in as ${access.role}`}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              {(Object.keys(ROLE_HELP) as (keyof typeof ROLE_HELP)[]).map((role) => (
                <div key={role}>
                  <dt className="font-medium">
                    <span className="capitalize">{role}</span>{" "}
                    <span className="text-muted-foreground text-xs font-normal">
                      · {permissionsFor(role).length} permissions
                    </span>
                  </dt>
                  <dd className="text-muted-foreground text-xs">{ROLE_HELP[role]}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      </TeamManager>
    </>
  );
}
