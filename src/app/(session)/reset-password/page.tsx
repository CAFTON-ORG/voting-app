import type { Metadata } from "next";

import { AuthShell } from "@/features/session/components/auth-shell";
import { ResetPasswordForm } from "@/features/session/components/session-forms";
import { redirect } from "next/navigation";

import { requireUser } from "@/lib/auth/dal";
import { emailSignInEnabled } from "@/lib/auth/email-sign-in";

export const metadata: Metadata = { title: "Set a new password" };
export const dynamic = "force-dynamic";

export default async function ResetPasswordPage() {
  if (!emailSignInEnabled()) redirect("/sign-in");
  // The emailed link signs the person in first (see /auth/callback); without it there is nothing to reset.
  await requireUser();
  return (
    <AuthShell title="Set a new password" description="Choose a password you do not use anywhere else.">
      <ResetPasswordForm />
    </AuthShell>
  );
}
