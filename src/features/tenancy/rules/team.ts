import type { MemberRole } from "../types/core";

/** Roles a person may hand out. Owners hand out any; managers only the two below them. */
export function assignableRoles(actor: MemberRole): readonly MemberRole[] {
  if (actor === "owner") return ["owner", "manager", "officer", "auditor"];
  if (actor === "manager") return ["officer", "auditor"];
  return [];
}

/** Whether `actor` may change or remove someone who currently holds `target`. */
export function canManageRole(actor: MemberRole, target: MemberRole): boolean {
  if (actor === "owner") return true;
  if (actor === "manager") return target === "officer" || target === "auditor";
  return false;
}

export type TeamCheck = { ok: true } | { ok: false; error: string };

/**
 * A role change or removal. The organization must always keep an owner, and nobody may reach above their
 * own level. `newRole` null means removal. Pure: the caller supplies the counts from the same transaction.
 */
export function checkMemberChange(input: {
  actor: MemberRole;
  target: MemberRole;
  newRole: MemberRole | null;
  ownerCount: number;
  /** The person being changed is the one making the change. */
  self?: boolean;
}): TeamCheck {
  const { actor, target, newRole, ownerCount, self } = input;
  if (self && newRole === null) return { ok: false, error: "You cannot remove yourself. Ask another owner to do it." };
  if (self && newRole !== target)
    return { ok: false, error: "You cannot change your own role. Ask another owner to do it." };
  if (!canManageRole(actor, target)) return { ok: false, error: "You cannot change this person's access." };
  if (newRole && !assignableRoles(actor).includes(newRole))
    return { ok: false, error: "You cannot give someone that role." };
  if (target === "owner" && newRole !== "owner" && ownerCount <= 1)
    return { ok: false, error: "An organization needs at least one owner. Make someone else an owner first." };
  return { ok: true };
}

/** Whether an invitation for this email and role may be created now. */
export function checkInvite(input: { actor: MemberRole; role: MemberRole }): TeamCheck {
  return assignableRoles(input.actor).includes(input.role)
    ? { ok: true }
    : { ok: false, error: "You cannot invite someone with that role." };
}

export const INVITE_DAYS = 7;
