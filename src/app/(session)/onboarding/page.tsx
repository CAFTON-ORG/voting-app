import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Button } from "@/components/ui/button";
import { AuthShell } from "@/features/session/components/auth-shell";
import { PendingInvitations } from "@/features/tenancy/components/pending-invitations";
import { OnboardingWizard } from "@/features/tenancy/components/onboarding-wizard";
import { listPendingInvitationsFor } from "@/features/tenancy/repository/invitations";
import { listMyOrganizations } from "@/features/tenancy/repository/organizations";
import { requireUser } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Set up your organization" };
export const dynamic = "force-dynamic";

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ own?: string; new?: string }>;
}) {
  const user = await requireUser();
  const { own, new: another } = await searchParams;
  // Someone who already has an organization comes here only by asking to add one.
  if (!another && (await listMyOrganizations(user.id)).length > 0) redirect("/dashboard");

  // Someone who was invited belongs to an organization that already exists: offer to join it before asking for a new one.
  const invitations = own || another ? [] : await listPendingInvitationsFor(user.email);
  if (invitations.length > 0) {
    return (
      <AuthShell
        title="You have been invited"
        description={`Join the organization that invited ${user.email}. There is nothing to set up.`}
      >
        <PendingInvitations invitations={invitations} />
        <Button
          variant="ghost"
          className="mt-3 w-full"
          render={<Link href="/onboarding?own=1">No thanks, I run my own organization</Link>}
        />
      </AuthShell>
    );
  }

  return <OnboardingWizard />;
}
