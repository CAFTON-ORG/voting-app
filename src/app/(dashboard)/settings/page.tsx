import type { Metadata } from "next";
import Link from "next/link";

import { DefinitionList } from "@/components/shared/definition-list";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { MfaSettings } from "@/features/session/components/mfa-forms";
import { LeaveOrganization } from "@/features/tenancy/components/leave-organization";
import { LogoForm } from "@/features/tenancy/components/logo-form";
import { SettingsForm } from "@/features/tenancy/components/settings-form";
import { listMembers } from "@/features/tenancy/repository/memberships";
import { getLogoState } from "@/features/tenancy/repository/organizations";
import { can } from "@/features/tenancy/rules/permissions";
import { getAssurance, getCurrentUser, requireTenant } from "@/lib/auth/dal";
import { isPlatformAdmin } from "@/lib/auth/platform-admin";
import { publicSitePath } from "@/lib/public-url";
import { publicMediaUrl } from "@/lib/storage";
import { TIME_ZONES } from "@/lib/time-zones";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const access = await requireTenant();
  const { organization } = access;
  const canEdit = can(access.role, "organization:manage");
  const assurance = await getAssurance();
  const factors = isSupabaseConfigured ? (await (await createClient()).auth.mfa.listFactors()).data : null;
  const factorId = factors?.totp.find((f) => f.status === "verified")?.id ?? null;
  const [logo, user] = await Promise.all([getLogoState(access), getCurrentUser()]);
  const platformAdmin = user ? await isPlatformAdmin(user.email) : false;
  const owners = (await listMembers(access)).filter((member) => member.role === "owner").length;

  return (
    <>
      <PageHeader
        title="Settings"
        description="Your organization's name, time zone and logo, and your sign-in security."
      />
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Organization</CardTitle>
              <CardDescription>The name voters see, and the time zone your votes run in.</CardDescription>
            </CardHeader>
            <CardContent>
              {canEdit ? (
                <SettingsForm name={organization.name} timeZone={organization.timeZone} zones={TIME_ZONES} />
              ) : (
                <p className="text-muted-foreground text-sm">Only the owner can change this.</p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Logo</CardTitle>
              <CardDescription>Shown beside your name on your website and voting pages.</CardDescription>
            </CardHeader>
            <CardContent>
              {canEdit ? (
                <LogoForm organizationName={organization.name} logoUrl={publicMediaUrl(logo.path, logo.version)} />
              ) : (
                <p className="text-muted-foreground text-sm">Only the owner can change this.</p>
              )}
            </CardContent>
          </Card>
        </div>
        <div className="flex flex-col gap-6">
          <MfaSettings
            available={isSupabaseConfigured}
            factorId={factorId}
            passedSecondStep={assurance.current === "aal2"}
          />
          <Card>
            <CardHeader>
              <CardTitle>Leaving</CardTitle>
              <CardDescription>Step away from this organization.</CardDescription>
            </CardHeader>
            <CardContent>
              <LeaveOrganization
                name={organization.name}
                canLeave={access.role !== "owner" || owners > 1}
                canClose={canEdit}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Organization details</CardTitle>
            </CardHeader>
            <CardContent>
              <DefinitionList
                columns={1}
                items={[
                  {
                    label: "Website",
                    value: <span className="font-mono text-xs">{publicSitePath(organization.slug)}</span>,
                  },
                  { label: "Time zone", value: organization.timeZone },
                ]}
              />
            </CardContent>
          </Card>
          {platformAdmin && <Button variant="outline" render={<Link href="/admin">Platform admin</Link>} />}
        </div>
      </div>
    </>
  );
}
