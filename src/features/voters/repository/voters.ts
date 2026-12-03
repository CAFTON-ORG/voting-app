import "server-only";

import { z } from "zod";

import { pageWindow, type Page } from "@/lib/pagination";
import type { TableParams } from "@/lib/table-params";
import { withTenant } from "@/server/tenant";
import type { TenantContext, Tx } from "@/server/tenant-context";

export interface VoterRow {
  id: string;
  eventId: string;
  eventName: string;
  name: string;
  email: string | null;
  group: string;
  codeHint: string | null;
  voted: boolean;
  createdAt: Date;
}

/** An erased voter keeps a placeholder address that reaches nobody; screens and files show nothing instead. */
const shownEmail = (email: string | null) => (email?.endsWith("@erased.invalid") ? null : email);

/** One page of voters, for one event or across the organization. Whether they voted, never how or exactly when. */
export async function listVotersPage(
  ctx: TenantContext,
  params: TableParams,
  eventId?: string,
): Promise<Page<VoterRow>> {
  const needle = params.q.trim();
  const only = eventId ?? (z.uuid().safeParse(params.filters.event).success ? params.filters.event : undefined);
  const where = {
    organizationId: ctx.organizationId,
    event: { deletedAt: null },
    ...(only ? { eventId: only } : {}),
    ...(params.filters.status === "voted" ? { participations: { some: {} } } : {}),
    ...(params.filters.status === "waiting" ? { participations: { none: {} } } : {}),
    ...(needle
      ? {
          OR: [
            { name: { contains: needle, mode: "insensitive" as const } },
            { email: { contains: needle.toLowerCase() } },
            { groupLabel: { contains: needle, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
  return withTenant(ctx, async (tx) => {
    const total = await tx.voter.count({ where });
    const window = pageWindow(total, params.page, params.pageSize);
    const rows = await tx.voter.findMany({
      where,
      orderBy:
        params.sort === "name"
          ? [{ name: params.dir }, { email: params.dir }]
          : [{ createdAt: params.dir }, { id: "asc" }],
      skip: window.skip,
      take: window.take,
      include: { event: { select: { name: true } }, _count: { select: { participations: true } } },
    });
    return {
      items: rows.map((row) => ({
        id: row.id,
        eventId: row.eventId,
        eventName: row.event.name,
        name: row.name,
        email: shownEmail(row.email),
        group: row.groupLabel,
        codeHint: row.codeHint,
        voted: row._count.participations > 0,
        createdAt: row.createdAt,
      })),
      total,
      page: window.page,
      pageSize: window.pageSize,
      pageCount: window.pageCount,
    };
  });
}

export interface TurnoutRow {
  id: string;
  eventId: string;
  eventName: string;
  email: string;
  /** From their Google account, when they have signed in to this app (or were imported from the first one). */
  name: string | null;
  avatarUrl: string | null;
}

/**
 * Who voted in events without a voter list (open to any account, or to email domains): each person's address and the
 * event. Never when and never how: a participation is never linked to a ballot (ADR 0013). People who voted with an
 * access code have no address and are not listed; listed voters are in listVotersPage.
 */
export async function listTurnoutPage(
  ctx: TenantContext,
  params: TableParams,
  eventId?: string,
): Promise<Page<TurnoutRow>> {
  const needle = params.q.trim().toLowerCase();
  const only = eventId ?? (z.uuid().safeParse(params.filters.event).success ? params.filters.event : undefined);
  const where = {
    organizationId: ctx.organizationId,
    voterId: null,
    email: { not: null, ...(needle ? { contains: needle } : {}) },
    event: { deletedAt: null },
    ...(only ? { eventId: only } : {}),
  };
  return withTenant(ctx, async (tx) => {
    const total = await tx.participation.count({ where });
    const window = pageWindow(total, params.page, params.pageSize);
    const rows = await tx.participation.findMany({
      where,
      orderBy: [{ email: params.dir }, { id: "asc" }],
      skip: window.skip,
      take: window.take,
      select: { id: true, eventId: true, email: true, userId: true, event: { select: { name: true } } },
    });
    // Names and photos through voter_profiles: only for people who voted in this organization's events.
    const ids = [...new Set(rows.map((row) => row.userId).filter((id): id is string => id !== null))];
    const profiles = ids.length
      ? await tx.$queryRaw<{ id: string; full_name: string | null; avatar_url: string | null }[]>`
          SELECT id::text, full_name, avatar_url FROM voter_profiles(${ids}::uuid[])`
      : [];
    const profile = new Map(profiles.map((p) => [p.id, p]));
    return {
      items: rows
        .map((row) => {
          const found = row.userId ? profile.get(row.userId) : undefined;
          return {
            id: row.id,
            eventId: row.eventId,
            eventName: row.event.name,
            email: shownEmail(row.email),
            name: found?.full_name ?? null,
            avatarUrl: found?.avatar_url ?? null,
          };
        })
        .filter((row): row is TurnoutRow => row.email !== null),
      total,
      page: window.page,
      pageSize: window.pageSize,
      pageCount: window.pageCount,
    };
  });
}

/** The whole list for one event, for a spreadsheet: who is on it and whether they voted. Never when, and never how. */
export async function listVotersForExport(ctx: TenantContext, eventId: string) {
  return withTenant(ctx, async (tx) => {
    const rows = await tx.voter.findMany({
      where: { organizationId: ctx.organizationId, eventId, event: { deletedAt: null } },
      orderBy: [{ groupLabel: "asc" }, { name: "asc" }, { email: "asc" }],
      include: { _count: { select: { participations: true } } },
    });
    return rows.map((row) => ({
      name: row.name,
      email: shownEmail(row.email),
      group: row.groupLabel,
      codeHint: row.codeHint,
      voted: row._count.participations > 0,
    }));
  });
}

/**
 * Removes names and addresses from a finalized event. The database refuses any other state and returns -1.
 * Call inside the transaction that records it.
 */
export async function eraseVoterDetails(tx: Tx, eventId: string): Promise<number> {
  const rows = await tx.$queryRaw<{ erased: number }[]>`SELECT erase_voter_details(${eventId}::uuid) AS erased`;
  return rows[0]?.erased ?? -1;
}

/**
 * Gives each voter named a new code, in one statement, so a list of thousands takes one trip to the database. Call
 * inside the transaction that records it.
 */
export async function setCodes(
  tx: Tx,
  organizationId: string,
  rows: { id: string; codeHash: string; codeHint: string }[],
): Promise<void> {
  for (let start = 0; start < rows.length; start += 5000) {
    const batch = rows.slice(start, start + 5000).map((r) => ({ id: r.id, hash: r.codeHash, hint: r.codeHint }));
    await tx.$executeRaw`
      UPDATE voters v SET code_hash = n.hash, code_hint = n.hint
        FROM jsonb_to_recordset(${JSON.stringify(batch)}::jsonb) AS n(id uuid, hash text, hint text)
       WHERE v.organization_id = ${organizationId}::uuid AND v.id = n.id`;
  }
}
