import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthShell } from "@/features/session/components/auth-shell";
import { safeRedirectPath } from "@/features/session/rules/redirect";
import { SignUpForm } from "@/features/session/components/session-forms";
import { getCurrentUser } from "@/lib/auth/dal";
import { emailSignInEnabled } from "@/lib/auth/email-sign-in";

export const metadata: Metadata = { title: "Create account" };
export const dynamic = "force-dynamic";

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await getCurrentUser()) redirect(safeRedirectPath(next));
  // Sign-in is Google only: signing in also creates the account.
  if (!emailSignInEnabled()) redirect(next ? `/sign-in?${new URLSearchParams({ next }).toString()}` : "/sign-in");

  return (
    <AuthShell
      title="Create your account"
      description="Takes a minute. You will add your organization next."
      footer={
        <span>
          Already have an account?{" "}
          <Link
            href={next ? `/sign-in?${new URLSearchParams({ next }).toString()}` : "/sign-in"}
            className="text-foreground underline underline-offset-4"
          >
            Sign in
          </Link>
        </span>
      }
    >
      <SignUpForm next={next} />
    </AuthShell>
  );
}
