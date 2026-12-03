import "server-only";

import { withTenant } from "@/server/tenant";
import type { ActorContext, TenantContext, Tx } from "@/server/tenant-context";

import { planOf, type LimitKind, type PlanId, type Usage } from "../rules/plans";

export async function getPlan(tx: Tx, ctx: ActorContext): Promise<PlanId> {
  const row = await tx.organization.findFirst({ where: { id: ctx.organizationId }, select: { plan: true } });
  return planOf(row?.plan ?? "free");
}

/** How many of one thing the organization has now. `votersPerEvent` is the largest voter list of a live event. */
export async function countFor(tx: Tx, ctx: ActorContext, kind: LimitKind): Promise<number> {
  const where = { organizationId: ctx.organizationId };
  switch (kind) {
    case "activeEvents":
      return tx.event.count({
        where: { ...where, deletedAt: null, archivedAt: null, state: { not: "finalized" } },
      });
    case "members": {
      const [members, invitations] = await Promise.all([
        tx.membership.count({ where: { ...where, deletedAt: null } }),
        tx.invitation.count({
          where: { ...where, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
        }),
      ]);
      return members + invitations;
    }
    case "votersPerEvent": {
      const rows = await tx.voter.groupBy({
        by: ["eventId"],
        where: { ...where, event: { deletedAt: null, archivedAt: null } },
        _count: { _all: true },
      });
      return rows.reduce((most, row) => Math.max(most, row._count._all), 0);
    }
  }
}

/** The plan and every count, for the plans page. */
export async function getPlanAndUsage(ctx: TenantContext): Promise<{ plan: PlanId; usage: Usage }> {
  return withTenant(ctx, async (tx) => {
    const plan = await getPlan(tx, ctx);
    const activeEvents = await countFor(tx, ctx, "activeEvents");
    const members = await countFor(tx, ctx, "members");
    const votersPerEvent = await countFor(tx, ctx, "votersPerEvent");
    return { plan, usage: { activeEvents, members, votersPerEvent } };
  });
}
