import "server-only";

import { planOf } from "@/features/plans/rules/plans";
import { withTenant, withUser } from "@/server/tenant";
import type { TenantContext, Tx } from "@/server/tenant-context";

import type { MemberRole, OrganizationView } from "../types/core";

const select = {
  id: true,
  slug: true,
  name: true,
  timeZone: true,
  plan: true,
  suspendedAt: true,
  suspendedReason: true,
} as const;

type Row = {
  id: string;
  slug: string;
  name: string;
  timeZone: string;
  plan: string;
  suspendedAt: Date | null;
  suspendedReason: string | null;
};

const toView = ({ suspendedAt, suspendedReason, plan, ...row }: Row): OrganizationView => ({
  ...row,
  plan: planOf(plan),
  suspended: suspendedAt ? { reason: suspendedReason } : null,
});

/** The organizations a signed-in user belongs to (the organization switcher). */
export async function listMyOrganizations(userId: string): Promise<OrganizationView[]> {
  const rows = await withUser(userId, (tx) =>
    tx.organization.findMany({
      where: { deletedAt: null },
      select,
      orderBy: { name: "asc" },
    }),
  );
  return rows.map(toView);
}

/**
 * Every organization the person belongs to, with their role in each, in one query. The sign-in check needs both on every
 * page, and two separate transactions cost two sets of round trips.
 */
export async function listMyAccess(
  userId: string,
): Promise<{ organization: OrganizationView; role: MemberRole; avatarUrl: string | null }[]> {
  const rows = await withUser(userId, (tx) =>
    tx.membership.findMany({
      where: { userId, deletedAt: null, organization: { deletedAt: null } },
      select: { role: true, organization: { select }, user: { select: { avatarUrl: true } } },
    }),
  );
  return rows
    .map((row) => ({
      organization: toView(row.organization),
      role: row.role as MemberRole,
      avatarUrl: row.user.avatarUrl,
    }))
    .sort((a, b) => a.organization.name.localeCompare(b.organization.name));
}

/** The active organization. */
export async function getOrganization(ctx: TenantContext): Promise<OrganizationView | null> {
  const row = await withTenant(ctx, (tx) =>
    tx.organization.findFirst({ where: { id: ctx.organizationId, deletedAt: null }, select }),
  );
  return row ? toView(row) : null;
}

/** Where the organization logo is stored and when it was set, or nulls when it has none. */
export async function getLogoState(ctx: TenantContext): Promise<{ path: string | null; version: number | null }> {
  const row = await withTenant(ctx, (tx) =>
    tx.organization.findFirst({ where: { id: ctx.organizationId }, select: { logoPath: true, logoUpdatedAt: true } }),
  );
  return { path: row?.logoPath ?? null, version: row?.logoUpdatedAt?.getTime() ?? null };
}

export async function getLogoPath(ctx: TenantContext): Promise<string | null> {
  return (await getLogoState(ctx)).path;
}

/** Saves the person's sign-in photo on their user row (the database function does nothing when it is unchanged). */
export async function saveUserAvatar(userId: string, url: string | null): Promise<void> {
  await withUser(userId, (tx) => tx.$executeRaw`SELECT user_set_avatar(${userId}::uuid, ${url ?? ""})`);
}

/**
 * Closes the active organization: its dashboard and public pages stop, nothing is erased, and open invitations are
 * cancelled. Refused (returns false) while any vote is scheduled, open or paused. Call inside the transaction that
 * records it.
 */
export async function closeOrganization(tx: Tx, ctx: TenantContext): Promise<boolean> {
  const organizationId = ctx.organizationId;
  // Locked, so no vote can be scheduled or opened between the count and the closing.
  await tx.$queryRaw`SELECT id FROM events WHERE organization_id = ${organizationId}::uuid FOR UPDATE`;
  const running = await tx.event.count({
    where: { organizationId, deletedAt: null, state: { in: ["scheduled", "open", "paused"] } },
  });
  if (running > 0) return false;
  await tx.invitation.updateMany({
    where: { organizationId, acceptedAt: null, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  await tx.organization.update({ where: { id: organizationId }, data: { deletedAt: new Date() } });
  return true;
}
