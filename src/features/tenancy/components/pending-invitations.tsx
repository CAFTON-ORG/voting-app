"use client";

import { useActionState } from "react";

import { FormFeedback } from "@/components/shared/form-feedback";
import { Button } from "@/components/ui/button";

import { acceptPendingInvitationAction, type AcceptState } from "../actions/invitations";

const initial: AcceptState = {};

const ROLE_WORDS = {
  owner: "an owner",
  manager: "a manager",
  officer: "an election officer",
  auditor: "an auditor",
} as const;

/** One open invitation, with the button that joins it. */
function Invitation({
  hash,
  organizationName,
  role,
}: {
  hash: string;
  organizationName: string;
  role: keyof typeof ROLE_WORDS;
}) {
  const [state, action, pending] = useActionState(acceptPendingInvitationAction, initial);
  return (
    <form action={action} className="grid gap-3 rounded-xl border p-4">
      <input type="hidden" name="hash" value={hash} />
      <div>
        <p className="font-medium">{organizationName}</p>
        <p className="text-muted-foreground text-sm">You were invited as {ROLE_WORDS[role]}.</p>
      </div>
      <FormFeedback state={state} />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Joining…" : `Join ${organizationName}`}
      </Button>
    </form>
  );
}

/**
 * Shown instead of "Set up your organization" when the signed-in person was invited somewhere. They belong to an organization
 * that already exists, so asking them for an organization name would be wrong.
 */
export function PendingInvitations({
  invitations,
}: {
  invitations: { tokenHash: string; organizationName: string; role: keyof typeof ROLE_WORDS }[];
}) {
  return (
    <div className="grid gap-3">
      {invitations.map((invitation) => (
        <Invitation
          key={invitation.tokenHash}
          hash={invitation.tokenHash}
          organizationName={invitation.organizationName}
          role={invitation.role}
        />
      ))}
    </div>
  );
}
