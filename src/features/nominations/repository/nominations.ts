import "server-only";

import { cache } from "react";

import { loadContests } from "@/features/events/repository/events";
import { parsePage } from "@/features/events/rules/page";
import type { AccessMode, EventState } from "@/features/events/types/core";
import { planAllows } from "@/features/plans/rules/features";
import { planOf } from "@/features/plans/rules/plans";
import { contactOf, parseSite } from "@/features/org-site/rules/site";
import { publicMediaUrl } from "@/lib/storage";
import { withPublic, withSystem, withTenant } from "@/server/tenant";
import type { TenantContext, Tx } from "@/server/tenant-context";

import { nominable } from "../rules/nomination";
import type { NominationRow, NominationStatus, OwnNomination } from "../types/core";

const SLUG = /^[a-z0-9-]{3,60}$/;

/**
 * A draft event that is taking nominations, as a visitor may see it: its name, who may file and the questions. Null for
 * anything else, including an event that has moved on. Memoised per request.
 */
export const getNominationEvent = cache(async (slug: string) => {
  if (!SLUG.test(slug)) return null;
  const rows = await withSystem(
    (tx) => tx.$queryRaw<{ organization_id: string; event_id: string }[]>`SELECT * FROM nomination_event(${slug})`,
  );
  const found = rows[0];
  if (!found) return null;
  const organizationId = found.organization_id;
  return withPublic(organizationId, async (tx) => {
    const organization = await tx.organization.findFirst({
      where: { id: organizationId },
      select: { name: true, slug: true, plan: true, logoPath: true, logoUpdatedAt: true, timeZone: true, site: true },
    });
    const event = await tx.event.findFirst({ where: { organizationId, id: found.event_id, deletedAt: null } });
    if (!organization || !event) return null;
    const contests = await loadContests(tx, organizationId, event.id);
    return {
      organizationId,
      id: event.id,
      slug: event.slug,
      name: event.name,
      summary: event.summary,
      state: event.state as EventState,
      access: event.access as AccessMode,
      allowedDomains: event.allowedDomains,
      nominationsOpen: event.nominationsOpen,
      nominationsCloseAt: event.nominationsCloseAt,
      theme: parsePage(event.page).theme,
      cover: parsePage(event.page).cover,
      questions: nominable(contests).map((c) => ({ id: c.id, title: c.title })),
      organization: {
        name: organization.name,
        slug: organization.slug,
        timeZone: organization.timeZone,
        logoUrl: publicMediaUrl(organization.logoPath, organization.logoUpdatedAt?.getTime()),
        poweredBy: !planAllows(planOf(organization.plan), "remove_branding"),
        contact: contactOf(parseSite(organization.site)),
      },
    };
  });
});

/** What this signed-in person has filed for one event, newest first. Nobody else's. */
export async function listOwnNominations(
  organizationId: string,
  eventId: string,
  userId: string,
): Promise<OwnNomination[]> {
  return withPublic(organizationId, async (tx) => {
    const rows = await tx.nomination.findMany({
      where: { organizationId, eventId, nominatorUserId: userId },
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, status: true, contest: { select: { title: true } } },
    });
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      question: row.contest.title,
      status: row.status as NominationStatus,
    }));
  });
}

/** Files one nomination through the one database function that may. Returns its answer. */
export async function writeNomination(input: {
  organizationId: string;
  eventId: string;
  contestId: string;
  userId: string;
  email: string;
  name: string;
  subtitle: string;
  statement: string;
}): Promise<string> {
  return withPublic(input.organizationId, async (tx) => {
    const rows = await tx.$queryRaw<{ outcome: string }[]>`
      SELECT file_nomination(
        ${input.eventId}::uuid, ${input.contestId}::uuid, ${input.userId}::uuid, ${input.email},
        ${input.name}, ${input.subtitle}, ${input.statement}
      ) AS outcome`;
    return rows[0]?.outcome ?? "not_found";
  });
}

/** Every nomination of one event, those still waiting first. */
export async function listNominations(ctx: TenantContext, eventId: string): Promise<NominationRow[]> {
  return withTenant(ctx, async (tx) => {
    const rows = await tx.nomination.findMany({
      where: { organizationId: ctx.organizationId, eventId },
      orderBy: { createdAt: "asc" },
      take: 500,
      include: { contest: { select: { title: true } } },
    });
    const order: Record<NominationStatus, number> = { pending: 0, accepted: 1, declined: 2 };
    return rows
      .map((row) => ({
        id: row.id,
        contestId: row.contestId,
        question: row.contest.title,
        name: row.name,
        subtitle: row.subtitle,
        statement: row.statement,
        filedBy: row.nominatorEmail,
        status: row.status as NominationStatus,
        onBallot: row.status === "accepted" && row.optionId !== null,
        createdAt: row.createdAt,
      }))
      .sort((x, y) => order[x.status] - order[y.status]);
  });
}

/** One nomination, for deciding on it inside the caller's transaction. */
export async function getNomination(tx: Tx, organizationId: string, eventId: string, id: string) {
  return tx.nomination.findFirst({
    where: { organizationId, eventId, id },
    include: { contest: { select: { method: true } } },
  });
}

/** Records what the organizer decided. Call inside the transaction that records it in the activity log. */
export async function setNominationStatus(
  tx: Tx,
  ctx: TenantContext,
  id: string,
  status: Exclude<NominationStatus, "pending">,
  optionId: string | null,
): Promise<void> {
  await tx.nomination.updateMany({
    where: { organizationId: ctx.organizationId, id },
    data: { status, optionId, decidedBy: ctx.userId, decidedAt: new Date() },
  });
}
