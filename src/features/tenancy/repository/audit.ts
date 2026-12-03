import "server-only";

import { pageWindow, type Page } from "@/lib/pagination";
import type { TableParams } from "@/lib/table-params";
import { withTenant } from "@/server/tenant";
import type { ActorContext, TenantContext, Tx } from "@/server/tenant-context";

import type { AuditEventInput, AuditEventView } from "../types/core";

/**
 * Writes an audit event inside the caller's transaction, so the event and the change it describes
 * commit or roll back together. Every mutation calls this (AGENTS.md).
 */
export async function recordAudit(tx: Tx, ctx: ActorContext, event: AuditEventInput) {
  await tx.auditEvent.create({
    data: {
      organizationId: ctx.organizationId,
      actorUserId: ctx.userId,
      action: event.action,
      entity: event.entity,
      entityId: event.entityId ?? null,
      data: event.data ?? {},
    },
  });
}

/** Newest first. */
export async function listAuditEvents(ctx: TenantContext, limit = 50): Promise<AuditEventView[]> {
  return withTenant(ctx, (tx) =>
    tx.auditEvent.findMany({
      where: { organizationId: ctx.organizationId },
      select: {
        id: true,
        action: true,
        entity: true,
        entityId: true,
        actorUserId: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: Math.min(Math.max(limit, 1), 200),
    }),
  );
}

export interface ActivityRow {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  actorAvatarUrl: string | null;
  createdAt: Date;
}

/** The latest events with who did them, for the dashboard feed. Newest first. */
export async function listRecentActivity(ctx: TenantContext, limit = 6): Promise<ActivityRow[]> {
  return withTenant(ctx, async (tx) => {
    const rows = await tx.auditEvent.findMany({
      where: { organizationId: ctx.organizationId },
      orderBy: { createdAt: "desc" },
      take: Math.min(Math.max(limit, 1), 20),
      select: {
        id: true,
        action: true,
        entity: true,
        entityId: true,
        createdAt: true,
        actor: { select: { fullName: true, email: true, avatarUrl: true } },
      },
    });
    return rows.map((row) => ({
      id: row.id,
      action: row.action,
      entity: row.entity,
      entityId: row.entityId,
      actorName: row.actor ? (row.actor.fullName ?? row.actor.email) : null,
      actorEmail: row.actor?.email ?? null,
      actorAvatarUrl: row.actor?.avatarUrl ?? null,
      createdAt: row.createdAt,
    }));
  });
}

/** One page of the activity log, newest first. `area` filters by what was changed; `q` matches the action. */
export async function listAuditPage(ctx: TenantContext, params: TableParams): Promise<Page<ActivityRow>> {
  const needle = params.q.trim().toLowerCase();
  const where = {
    organizationId: ctx.organizationId,
    ...(params.filters.area ? { entity: params.filters.area } : {}),
    ...(needle ? { action: { contains: needle.replace(/\s+/g, "_") } } : {}),
  };
  return withTenant(ctx, async (tx) => {
    const total = await tx.auditEvent.count({ where });
    const window = pageWindow(total, params.page, params.pageSize);
    const rows = await tx.auditEvent.findMany({
      where,
      orderBy: { createdAt: params.dir },
      skip: window.skip,
      take: window.take,
      select: {
        id: true,
        action: true,
        entity: true,
        entityId: true,
        createdAt: true,
        actor: { select: { fullName: true, email: true, avatarUrl: true } },
      },
    });
    return {
      items: rows.map((row) => ({
        id: row.id,
        action: row.action,
        entity: row.entity,
        entityId: row.entityId,
        actorName: row.actor ? (row.actor.fullName ?? row.actor.email) : null,
        actorEmail: row.actor?.email ?? null,
        actorAvatarUrl: row.actor?.avatarUrl ?? null,
        createdAt: row.createdAt,
      })),
      total,
      page: window.page,
      pageSize: window.pageSize,
      pageCount: window.pageCount,
    };
  });
}

/** The newest entries as rows for a spreadsheet. The reason a person gave, where there was one, comes along. */
export async function listAuditForExport(ctx: TenantContext, limit = 10_000) {
  return withTenant(ctx, async (tx) => {
    const rows = await tx.auditEvent.findMany({
      where: { organizationId: ctx.organizationId },
      orderBy: { createdAt: "desc" },
      take: limit,
      select: {
        action: true,
        entity: true,
        createdAt: true,
        data: true,
        actor: { select: { fullName: true, email: true } },
      },
    });
    return rows.map((row) => {
      const reason = (row.data as { reason?: unknown } | null)?.reason;
      return {
        at: row.createdAt,
        action: row.action,
        entity: row.entity,
        who: row.actor?.fullName ?? row.actor?.email ?? "System",
        email: row.actor?.email ?? "",
        reason: typeof reason === "string" ? reason : "",
      };
    });
  });
}
