import "server-only";

import { withTenant } from "@/server/tenant";
import { NotAMemberError, type TenantContext, type Tx } from "@/server/tenant-context";

import type { MemberRole, MemberView } from "../types/core";

/** The caller's role in the active organization. Throws NotAMemberError if they have none. */
export async function getMyRole(ctx: TenantContext): Promise<MemberRole> {
  return withTenant(ctx, async (tx) => {
    const row = await tx.membership.findFirst({
      where: { organizationId: ctx.organizationId, userId: ctx.userId, deletedAt: null },
      select: { role: true },
    });
    // withTenant has already proven membership, so a missing row means it was removed mid-request.
    if (!row) throw new NotAMemberError();
    return row.role as MemberRole;
  });
}

/** Everyone with a live membership in the active organization. */
export async function listMembers(ctx: TenantContext): Promise<MemberView[]> {
  return withTenant(ctx, async (tx) => {
    const rows = await tx.membership.findMany({
      where: { organizationId: ctx.organizationId, deletedAt: null },
      include: { user: { select: { email: true, fullName: true, avatarUrl: true } } },
      orderBy: { createdAt: "asc" },
    });
    return rows.map((row) => ({
      membershipId: row.id,
      userId: row.userId,
      email: row.user.email,
      fullName: row.user.fullName,
      avatarUrl: row.user.avatarUrl,
      role: row.role as MemberRole,
    }));
  });
}

export interface MembershipRow {
  id: string;
  userId: string;
  role: MemberRole;
}

export async function getMembership(tx: Tx, ctx: TenantContext, membershipId: string): Promise<MembershipRow | null> {
  const row = await tx.membership.findFirst({
    where: { organizationId: ctx.organizationId, id: membershipId, deletedAt: null },
    select: { id: true, userId: true, role: true },
  });
  return row ? { id: row.id, userId: row.userId, role: row.role as MemberRole } : null;
}

export const countOwners = (tx: Tx, ctx: TenantContext) =>
  tx.membership.count({ where: { organizationId: ctx.organizationId, role: "owner", deletedAt: null } });

/**
 * Locks the organization's owner rows until the transaction ends, so two owners changing each other at the same moment
 * are checked one after the other and the organization cannot end up with none.
 */
export async function lockOwners(tx: Tx, ctx: TenantContext): Promise<void> {
  await tx.$queryRaw`SELECT id FROM memberships
    WHERE organization_id = ${ctx.organizationId}::uuid AND role = 'owner' AND deleted_at IS NULL FOR UPDATE`;
}

/** Whether the address already belongs to a live member of the active organization. */
export async function isMemberEmail(tx: Tx, ctx: TenantContext, email: string): Promise<boolean> {
  const row = await tx.membership.findFirst({
    where: { organizationId: ctx.organizationId, deletedAt: null, user: { email } },
    select: { id: true },
  });
  return row !== null;
}

export async function setMemberRole(tx: Tx, ctx: TenantContext, membershipId: string, role: MemberRole) {
  await tx.membership.updateMany({
    where: { organizationId: ctx.organizationId, id: membershipId, deletedAt: null },
    data: { role },
  });
}

/** Removes access. The row stays (soft delete) so the audit trail still resolves who they were. */
export async function removeMembership(tx: Tx, ctx: TenantContext, membershipId: string) {
  await tx.membership.updateMany({
    where: { organizationId: ctx.organizationId, id: membershipId, deletedAt: null },
    data: { deletedAt: new Date() },
  });
}
