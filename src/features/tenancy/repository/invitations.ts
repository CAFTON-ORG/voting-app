import "server-only";

import { withSystem, withTenant } from "@/server/tenant";
import type { TenantContext, Tx } from "@/server/tenant-context";

import type { MemberRole } from "../types/core";

export interface InvitationView {
  id: string;
  email: string;
  role: MemberRole;
  expiresAt: Date;
  expired: boolean;
}

/** Open invitations of the active organization, newest first. */
export async function listOpenInvitations(ctx: TenantContext, now = new Date()): Promise<InvitationView[]> {
  return withTenant(ctx, async (tx) => {
    const rows = await tx.invitation.findMany({
      where: { organizationId: ctx.organizationId, acceptedAt: null, revokedAt: null },
      orderBy: { createdAt: "desc" },
    });
    return rows.map((row) => ({
      id: row.id,
      email: row.email,
      role: row.role as MemberRole,
      expiresAt: row.expiresAt,
      expired: row.expiresAt <= now,
    }));
  });
}

/** Closes any open invitation for the address, then opens a new one. Only the token's hash is stored. */
export async function createInvitation(
  tx: Tx,
  ctx: TenantContext,
  input: { email: string; role: MemberRole; tokenHash: string; expiresAt: Date },
): Promise<string> {
  await tx.invitation.updateMany({
    where: { organizationId: ctx.organizationId, email: input.email, acceptedAt: null, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  const row = await tx.invitation.create({
    data: {
      organizationId: ctx.organizationId,
      email: input.email,
      role: input.role,
      tokenHash: input.tokenHash,
      invitedBy: ctx.userId,
      expiresAt: input.expiresAt,
    },
    select: { id: true },
  });
  return row.id;
}

/** Whether an unexpired invitation for the address is waiting. */
export async function hasLiveInvitation(tx: Tx, ctx: TenantContext, email: string, now = new Date()): Promise<boolean> {
  const row = await tx.invitation.findFirst({
    where: { organizationId: ctx.organizationId, email, acceptedAt: null, revokedAt: null, expiresAt: { gt: now } },
    select: { id: true },
  });
  return row !== null;
}

export async function getOpenInvitation(tx: Tx, ctx: TenantContext, id: string) {
  return tx.invitation.findFirst({
    where: { organizationId: ctx.organizationId, id, acceptedAt: null, revokedAt: null },
  });
}

export async function revokeInvitation(tx: Tx, ctx: TenantContext, id: string): Promise<boolean> {
  const result = await tx.invitation.updateMany({
    where: { organizationId: ctx.organizationId, id, acceptedAt: null, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  return result.count === 1;
}

export type InvitationStatus = "pending" | "expired" | "accepted" | "revoked";

/** What the invitation page shows. Works before sign-in; reveals only the organization name, address and role. */
export async function previewInvitation(tokenHash: string) {
  const rows = await withSystem(
    (tx) =>
      tx.$queryRaw<{ organization_name: string; email: string; role: MemberRole; status: InvitationStatus }[]>`
      SELECT * FROM invitation_preview(${tokenHash})`,
  );
  const row = rows[0];
  return row ? { organizationName: row.organization_name, email: row.email, role: row.role, status: row.status } : null;
}

export type AcceptOutcome = "ok" | "not_found" | "expired" | "used" | "wrong_email";

/** Accepts for a signed-in person. The database checks the email, the expiry and that it is unused. */
export async function acceptInvitation(
  tokenHash: string,
  user: { id: string; email: string; name: string },
): Promise<{ outcome: AcceptOutcome; organizationId: string | null }> {
  const rows = await withSystem(
    (tx) =>
      tx.$queryRaw<{ outcome: AcceptOutcome; organization_id: string | null }[]>`
      SELECT * FROM invitation_accept(${tokenHash}, ${user.id}::uuid, ${user.email}, ${user.name})`,
  );
  const row = rows[0];
  return { outcome: row?.outcome ?? "not_found", organizationId: row?.organization_id ?? null };
}

export interface PendingInvitation {
  tokenHash: string;
  organizationName: string;
  role: MemberRole;
  expiresAt: Date;
}

/**
 * Open invitations for a signed-in person's verified email. Used when they have no organization yet, so someone who was
 * invited is offered to join it rather than asked to set up an organization of their own.
 */
export async function listPendingInvitationsFor(email: string): Promise<PendingInvitation[]> {
  const rows = await withSystem(
    (tx) =>
      tx.$queryRaw<{ token_hash: string; organization_name: string; role: MemberRole; expires_at: Date }[]>`
      SELECT * FROM invitations_pending_for(${email})`,
  );
  return rows.map((row) => ({
    tokenHash: row.token_hash,
    organizationName: row.organization_name,
    role: row.role,
    expiresAt: row.expires_at,
  }));
}
