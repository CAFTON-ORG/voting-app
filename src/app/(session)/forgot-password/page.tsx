import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { emailSignInEnabled } from "@/lib/auth/email-sign-in";

import { AuthShell } from "@/features/session/components/auth-shell";
import { ForgotPasswordForm } from "@/features/session/components/session-forms";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  if (!emailSignInEnabled()) redirect("/sign-in");
  return (
    <AuthShell
      title="Reset your password"
      description="Enter your email and we will send you a link."
      footer={
        <Link href="/sign-in" className="text-foreground underline underline-offset-4">
          Back to sign in
        </Link>
      }
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
