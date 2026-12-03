"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { assertWithinPlan, PlanLimitError } from "@/features/plans/services/limits";
import { requireTenant, requireUser } from "@/lib/auth/dal";
import { withTenant } from "@/server/tenant";

import { createInvitation, getOpenInvitation, hasLiveInvitation, revokeInvitation } from "../repository/invitations";
import { recordAudit } from "../repository/audit";
import {
  countOwners,
  getMembership,
  isMemberEmail,
  lockOwners,
  removeMembership,
  setMemberRole,
} from "../repository/memberships";
import { checkInvite, checkMemberChange, INVITE_DAYS } from "../rules/team";
import { MEMBER_ROLES, type MemberRole } from "../types/core";
import { inviteUrl, newInviteToken, sendInviteEmail } from "../services/invites";

export interface TeamState {
  saved?: true;
  error?: string;
  /** The invitation link, shown once so it can be shared when email is off or fails. */
  link?: string;
  emailed?: boolean;
  email?: string;
}

const inviteSchema = z.object({
  email: z
    .email("Enter a valid email address.")
    .max(254)
    .transform((value) => value.toLowerCase()),
  role: z.enum(MEMBER_ROLES),
});

/** Creates the invitation inside the caller's tenant transaction, then emails it (best effort). */
async function issue(
  access: Awaited<ReturnType<typeof requireTenant>>,
  email: string,
  role: MemberRole,
): Promise<TeamState> {
  const user = await requireUser();
  const { token, hash } = newInviteToken();
  const result = await withTenant(access, async (tx) => {
    if (await isMemberEmail(tx, access, email)) return { error: "That person is already on your team." } as const;
    try {
      // An open invitation for the same address is replaced, so it already has its place in the plan.
      if (!(await hasLiveInvitation(tx, access, email))) await assertWithinPlan(tx, access, "members");
    } catch (error) {
      if (error instanceof PlanLimitError) return { error: error.message } as const;
      throw error;
    }
    const id = await createInvitation(tx, access, {
      email,
      role,
      tokenHash: hash,
      expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000),
    });
    await recordAudit(tx, access, {
      action: "member.invited",
      entity: "member",
      entityId: id,
      data: { email, role },
    });
    return { ok: true } as const;
  });
  if ("error" in result) return { error: result.error };

  const link = inviteUrl(token);
  const emailed = await sendInviteEmail({
    to: email,
    organizationName: access.organization.name,
    inviterName: user.name,
    role,
    link,
    days: INVITE_DAYS,
  });
  revalidatePath("/team");
  return { saved: true, link, emailed, email };
}

export async function inviteMemberAction(_previous: TeamState, formData: FormData): Promise<TeamState> {
  const access = await requireTenant("members:manage");
  const parsed = inviteSchema.safeParse({ email: formData.get("email") ?? "", role: formData.get("role") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." };
  const allowed = checkInvite({ actor: access.role, role: parsed.data.role });
  if (!allowed.ok) return { error: allowed.error };
  return issue(access, parsed.data.email, parsed.data.role);
}

/** A new link for the same person and role. The old link stops working. */
export async function resendInvitationAction(id: string): Promise<TeamState> {
  const access = await requireTenant("members:manage");
  if (!z.uuid().safeParse(id).success) return { error: "That invitation no longer exists." };
  const open = await withTenant(access, (tx) => getOpenInvitation(tx, access, id));
  if (!open) return { error: "That invitation no longer exists." };
  const role = open.role as MemberRole;
  const allowed = checkInvite({ actor: access.role, role });
  if (!allowed.ok) return { error: allowed.error };
  return issue(access, open.email, role);
}

export async function revokeInvitationAction(id: string): Promise<TeamState> {
  const access = await requireTenant("members:manage");
  if (!z.uuid().safeParse(id).success) return { error: "That invitation no longer exists." };
  const done = await withTenant(access, async (tx) => {
    const open = await getOpenInvitation(tx, access, id);
    if (!open) return false;
    if (!checkInvite({ actor: access.role, role: open.role as MemberRole }).ok) return false;
    const revoked = await revokeInvitation(tx, access, id);
    if (revoked)
      await recordAudit(tx, access, {
        action: "invitation.revoked",
        entity: "member",
        entityId: id,
        data: { email: open.email },
      });
    return revoked;
  });
  if (!done) return { error: "That invitation no longer exists." };
  revalidatePath("/team");
  return { saved: true };
}

async function changeMember(membershipId: string, newRole: MemberRole | null): Promise<TeamState> {
  const access = await requireTenant("members:manage");
  if (!z.uuid().safeParse(membershipId).success) return { error: "That person is no longer on the team." };
  if (newRole !== null && !MEMBER_ROLES.includes(newRole)) return { error: "Pick a role." };

  const result = await withTenant(access, async (tx) => {
    const target = await getMembership(tx, access, membershipId);
    if (!target) return { error: "That person is no longer on the team." } as const;
    if (newRole === target.role) return { ok: true } as const;
    await lockOwners(tx, access);
    const check = checkMemberChange({
      actor: access.role,
      target: target.role,
      newRole,
      self: target.userId === access.userId,
      ownerCount: await countOwners(tx, access),
    });
    if (!check.ok) return { error: check.error } as const;

    if (newRole === null) await removeMembership(tx, access, membershipId);
    else await setMemberRole(tx, access, membershipId, newRole);
    await recordAudit(tx, access, {
      action: newRole === null ? "member.removed" : "member.role_changed",
      entity: "member",
      entityId: target.userId,
      data: { from: target.role, to: newRole },
    });
    return { ok: true } as const;
  });
  if ("error" in result) return { error: result.error };
  revalidatePath("/team");
  return { saved: true };
}

export async function changeMemberRoleAction(membershipId: string, role: string): Promise<TeamState> {
  // An unknown role must never fall through to removal, which is what a null role means.
  const valid = MEMBER_ROLES.find((r) => r === role);
  if (!valid) return { error: "Pick a role." };
  return changeMember(membershipId, valid);
}

export async function removeMemberAction(membershipId: string): Promise<TeamState> {
  return changeMember(membershipId, null);
}
