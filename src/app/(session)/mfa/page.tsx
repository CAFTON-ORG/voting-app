import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthShell } from "@/features/session/components/auth-shell";
import { MfaChallengeForm } from "@/features/session/components/mfa-forms";
import { getAssurance, getCurrentUser } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Two-step sign-in", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function MfaPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  // Not requireUser(): that sends people who still need this step right back here.
  if (!(await getCurrentUser())) redirect("/sign-in");
  const assurance = await getAssurance();
  if (assurance.next !== "aal2" || assurance.current === "aal2") redirect("/dashboard");

  return (
    <AuthShell title="Enter your code" description="Open your authenticator app and type the 6 digits it shows.">
      <MfaChallengeForm next={next} />
    </AuthShell>
  );
}
