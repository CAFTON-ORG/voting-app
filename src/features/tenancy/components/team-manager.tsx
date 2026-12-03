"use client";

import { useActionState, useState, useTransition, type ReactNode } from "react";
import { Check, Copy, Mail, UserPlus } from "lucide-react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Person } from "@/components/shared/person";
import { useShell } from "@/components/layout/shell-context";
import { SelectField, SelectInput } from "@/components/shared/select-field";
import { StatusBadge } from "@/components/shared/status-badge";
import { TextField } from "@/components/shared/text-field";
import { useFormChecks } from "@/hooks/use-form-checks";
import { checks } from "@/lib/form-checks";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/format";

import {
  changeMemberRoleAction,
  inviteMemberAction,
  removeMemberAction,
  resendInvitationAction,
  revokeInvitationAction,
  type TeamState,
} from "../actions/team";
import { assignableRoles, canManageRole } from "../rules/team";
import type { MemberRole } from "../types/core";
import { FormFeedback, notify } from "@/components/shared/form-feedback";

const initial: TeamState = {};

const ROLE_LABEL: Record<MemberRole, string> = {
  owner: "Owner",
  manager: "Manager",
  officer: "Election officer",
  auditor: "Auditor",
};
const roleOptions = (roles: readonly MemberRole[]) => roles.map((value) => ({ value, label: ROLE_LABEL[value] }));

export interface TeamMember {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  secondary?: string;
  avatarUrl?: string | null;
  role: MemberRole;
}
export interface TeamInvitation {
  id: string;
  email: string;
  role: MemberRole;
  expiresAt: string;
  expired: boolean;
}

/** Shows an invitation link once, so it can be shared by hand when email is off or does not arrive. */
function LinkNotice({ state }: { state: TeamState }) {
  const [copied, setCopied] = useState(false);
  if (!state.link) return null;
  return (
    <div role="status" className="bg-muted/50 grid gap-2 rounded-lg border p-3 text-sm">
      <p>
        {state.emailed
          ? `Invitation emailed to ${state.email}.`
          : `We could not email ${state.email} (email may not be set up). Share this link with them yourself.`}
      </p>
      <div className="flex items-center gap-2">
        <code className="bg-background min-w-0 flex-1 truncate rounded border px-2 py-1 text-xs">{state.link}</code>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(state.link!);
              setCopied(true);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <p className="text-muted-foreground text-xs">
        This link is shown once. Anyone with it can join, so send it only to them.
      </p>
    </div>
  );
}

function InviteForm({ actorRole }: { actorRole: MemberRole }) {
  const roles = assignableRoles(actorRole);
  const [role, setRole] = useState<string>(roles.includes("officer") ? "officer" : (roles[0] ?? ""));
  const [state, action, pending] = useActionState(inviteMemberAction, initial);
  const form = useFormChecks({ email: [checks.required("Enter their email address."), checks.email()] });
  return (
    <form action={action} onSubmit={form.onSubmit} noValidate className="grid gap-4">
      <TextField
        label="Email address"
        name="email"
        type="email"
        autoComplete="off"
        required
        maxLength={254}
        {...form.field("email")}
      />
      <SelectField
        label="Role"
        name="role"
        value={role}
        onValueChange={setRole}
        options={roleOptions(roles)}
        hint="You can change it later."
      />
      <FormFeedback state={state} />
      <Button type="submit" disabled={pending} className="w-fit">
        <UserPlus aria-hidden="true" /> {pending ? "Sending…" : "Send invitation"}
      </Button>
      <LinkNotice state={state} />
    </form>
  );
}

function MemberRow({ member, actorRole, isYou }: { member: TeamMember; actorRole: MemberRole; isYou: boolean }) {
  const { userAvatarUrl } = useShell();
  const [pending, startTransition] = useTransition();
  const [removing, setRemoving] = useState(false);
  // Nobody changes their own role: it keeps an organization from losing its owner by accident.
  const editable = !isYou && canManageRole(actorRole, member.role);
  const roles = [...new Set([...assignableRoles(actorRole), member.role])];

  const run = (task: () => Promise<TeamState>, done?: () => void) =>
    startTransition(async () => {
      const result = await task();
      notify(result);
      if (!result.error) done?.();
    });

  return (
    <li className="grid gap-2 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Person
          name={member.name}
          email={member.email}
          secondary={member.secondary}
          size="lg"
          avatarUrl={member.avatarUrl ?? (isYou ? userAvatarUrl : undefined)}
        />
        <div className="flex items-center gap-2">
          {isYou && <StatusBadge tone="neutral">You</StatusBadge>}
          {editable ? (
            <>
              <SelectInput
                aria-label={`Role of ${member.name}`}
                className="w-32"
                value={member.role}
                disabled={pending}
                options={roleOptions(roles)}
                onValueChange={(next) =>
                  next && next !== member.role && run(() => changeMemberRoleAction(member.membershipId, next))
                }
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-destructive"
                onClick={() => setRemoving(true)}
              >
                Remove
              </Button>
            </>
          ) : (
            <StatusBadge tone={member.role === "owner" ? "final" : "neutral"}>{ROLE_LABEL[member.role]}</StatusBadge>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        title={`Remove ${member.name}?`}
        description="They lose access to this organization right away. Their past activity stays in the activity log."
        confirmLabel="Remove"
        destructive
        pending={pending}
        onConfirm={() =>
          run(
            () => removeMemberAction(member.membershipId),
            () => setRemoving(false),
          )
        }
      />
    </li>
  );
}

function InvitationRow({ invitation, canAct }: { invitation: TeamInvitation; canAct: boolean }) {
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<TeamState>({});
  const run = (task: () => Promise<TeamState>) => startTransition(async () => setState(await task()));
  return (
    <li className="grid gap-2 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="bg-muted text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-full">
            <Mail className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{invitation.email}</p>
            <p className="text-muted-foreground text-xs">
              {ROLE_LABEL[invitation.role]} ·{" "}
              {invitation.expired ? "expired" : `expires ${formatDate(invitation.expiresAt)}`}
            </p>
          </div>
        </div>
        {canAct && (
          <div className="flex gap-1">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() => run(() => resendInvitationAction(invitation.id))}
            >
              Send again
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() => run(() => revokeInvitationAction(invitation.id))}
            >
              Cancel
            </Button>
          </div>
        )}
      </div>
      <FormFeedback state={state} />
      <LinkNotice state={state} />
    </li>
  );
}

/** Everyone on the team, their pending invitations, and (for owners and managers) the controls to change them. */
export function TeamManager({
  members,
  invitations,
  actorRole,
  userId,
  children,
}: {
  /** Anything that belongs under the lists, in the same column. */
  children?: ReactNode;
  members: TeamMember[];
  invitations: TeamInvitation[];
  actorRole: MemberRole;
  userId: string;
}) {
  const canInvite = assignableRoles(actorRole).length > 0;
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_22rem]">
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Members</CardTitle>
            <CardDescription>
              {members.length} {members.length === 1 ? "person has" : "people have"} access.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {members.map((member) => (
                <MemberRow
                  key={member.membershipId}
                  member={member}
                  actorRole={actorRole}
                  isYou={member.userId === userId}
                />
              ))}
            </ul>
          </CardContent>
        </Card>

        {invitations.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Pending invitations</CardTitle>
              <CardDescription>People who have not joined yet.</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="divide-y">
                {invitations.map((invitation) => (
                  <InvitationRow
                    key={invitation.id}
                    invitation={invitation}
                    canAct={assignableRoles(actorRole).includes(invitation.role)}
                  />
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
        {children}
      </div>

      {canInvite && (
        <Card className="xl:sticky xl:top-0">
          <CardHeader>
            <CardTitle>Invite someone</CardTitle>
            <CardDescription>
              They get an email with a link, valid for 7 days. They must sign in with that address.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <InviteForm actorRole={actorRole} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
