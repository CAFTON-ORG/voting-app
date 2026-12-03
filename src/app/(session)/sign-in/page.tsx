import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthShell } from "@/features/session/components/auth-shell";
import { SignInForm } from "@/features/session/components/session-forms";
import { safeRedirectPath } from "@/features/session/rules/redirect";
import { getCurrentUser } from "@/lib/auth/dal";
import { emailSignInEnabled } from "@/lib/auth/email-sign-in";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  const emailEnabled = emailSignInEnabled();
  if (await getCurrentUser()) redirect(safeRedirectPath(next));

  // A voter on the way to a ballot is not coming "back" to anything.
  const voting = safeRedirectPath(next, "").startsWith("/vote/");
  return (
    <AuthShell
      title={voting ? "Sign in to vote" : "Sign in"}
      description={
        error === "link"
          ? "That link has expired. Sign in, or request a new one."
          : "Use your Google account. It is set up the first time you sign in."
      }
      footer={
        // With Google only, signing in is also signing up, so there is no second door to offer.
        emailEnabled ? (
          <span>
            New here?{" "}
            <Link
              href={next ? `/sign-up?${new URLSearchParams({ next }).toString()}` : "/sign-up"}
              className="text-foreground underline underline-offset-4"
            >
              Create an account
            </Link>
          </span>
        ) : undefined
      }
    >
      <SignInForm next={next} emailEnabled={emailEnabled} />
    </AuthShell>
  );
}
