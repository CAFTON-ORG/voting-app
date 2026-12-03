import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { AuthShell } from "@/features/session/components/auth-shell";
import { AcceptInvitationForm } from "@/features/tenancy/components/accept-invitation-form";
import { previewInvitation } from "@/features/tenancy/repository/invitations";
import { hashInviteToken } from "@/features/tenancy/services/invites";
import { getCurrentUser } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Join a team", robots: { index: false } };
export const dynamic = "force-dynamic";

const ROLE_WORDS = {
  owner: "an owner",
  manager: "a manager",
  officer: "an election officer",
  auditor: "an auditor",
} as const;

export default async function InvitePage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const invitation = token.length >= 20 && token.length <= 100 ? await previewInvitation(hashInviteToken(token)) : null;

  if (!invitation || invitation.status !== "pending") {
    const why =
      invitation?.status === "expired"
        ? "This invitation has expired. Ask the organization to send a new one."
        : invitation
          ? "This invitation was already used or was cancelled."
          : "This invitation link is not valid.";
    return (
      <AuthShell title="Invitation unavailable" description={why}>
        <Button variant="outline" render={<Link href="/sign-in">Go to sign in</Link>} />
      </AuthShell>
    );
  }

  const user = await getCurrentUser();
  const next = `/invite?${new URLSearchParams({ token }).toString()}`;
  return (
    <AuthShell
      title={`Join ${invitation.organizationName}`}
      description={`You were invited as ${ROLE_WORDS[invitation.role]}, using ${invitation.email}.`}
    >
      {user ? (
        user.email.toLowerCase() === invitation.email ? (
          <AcceptInvitationForm token={token} organizationName={invitation.organizationName} />
        ) : (
          <div className="grid gap-3 text-sm">
            <p className="bg-muted/50 rounded-lg p-3">
              You are signed in as {user.email}, but this invitation is for {invitation.email}. Sign in with that
              address to accept it.
            </p>
            <Button
              variant="outline"
              render={<Link href={`/sign-in?${new URLSearchParams({ next }).toString()}`}>Switch account</Link>}
            />
          </div>
        )
      ) : (
        <div className="grid gap-3">
          <Button
            size="lg"
            render={<Link href={`/sign-in?${new URLSearchParams({ next }).toString()}`}>Continue to accept</Link>}
          />
          <p className="text-muted-foreground text-center text-xs">
            New here? Continue with Google using {invitation.email}: your account is created automatically and you come
            straight back to this invitation.
          </p>
        </div>
      )}
    </AuthShell>
  );
}
