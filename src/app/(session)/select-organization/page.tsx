import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthShell } from "@/features/session/components/auth-shell";
import { OrganizationPicker } from "@/features/tenancy/components/organization-picker";
import { listMyOrganizations } from "@/features/tenancy/repository/organizations";
import { requireUser } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Choose an organization" };
export const dynamic = "force-dynamic";

export default async function SelectOrganizationPage() {
  const user = await requireUser();
  const organizations = await listMyOrganizations(user.id);
  if (organizations.length === 0) redirect("/onboarding");

  return (
    <AuthShell
      title="Choose an organization"
      description="Pick the one to work in."
      footer={
        <Link href="/onboarding?new=1" className="text-foreground underline underline-offset-4">
          Add another organization
        </Link>
      }
    >
      <OrganizationPicker organizations={organizations} />
    </AuthShell>
  );
}
