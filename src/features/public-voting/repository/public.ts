import "server-only";

import { cache } from "react";

import { advanceEvents, loadContests } from "@/features/events/repository/events";
import { parsePage } from "@/features/events/rules/page";
import type { AccessMode, EventState, ResultsVisibility } from "@/features/events/types/core";
import { planAllows } from "@/features/plans/rules/features";
import { PLANS, planOf } from "@/features/plans/rules/plans";
import { contactOf, parseSite } from "@/features/org-site/rules/site";
import { publicMediaUrl } from "@/lib/storage";
import { withPublic, withPublicSlug, withSystem, withUser } from "@/server/tenant";

const SLUG = /^[a-z0-9-]{3,60}$/;

/**
 * An event as anyone may see it: never a draft, never a suspended organization's. Opens or closes it first if its
 * time has come. Memoised per request.
 */
export const getPublicEvent = cache(async (slug: string) => {
  if (!SLUG.test(slug)) return null;
  const found = await withPublicSlug(slug, (tx) =>
    tx.event.findFirst({
      where: { slug, deletedAt: null, state: { not: "draft" } },
      select: { id: true, organizationId: true },
    }),
  );
  if (!found) return null;
  return withPublic(found.organizationId, async (tx) => {
    await advanceEvents(tx, found.id);
    const organization = await tx.organization.findFirst({
      where: { id: found.organizationId, deletedAt: null },
      select: {
        name: true,
        slug: true,
        plan: true,
        logoPath: true,
        logoUpdatedAt: true,
        site: true,
        suspendedAt: true,
        timeZone: true,
      },
    });
    const row = await tx.event.findFirst({
      where: { organizationId: found.organizationId, id: found.id, deletedAt: null, state: { not: "draft" } },
    });
    if (!organization || organization.suspendedAt || !row) return null;
    const contests = await loadContests(tx, found.organizationId, found.id);
    // Without a voter list the plan's limit is on ballots; the database refuses them past it (cast_ballot).
    const limit =
      row.access === "account" || row.access === "domain"
        ? PLANS[planOf(organization.plan)].limits.votersPerEvent
        : null;
    const cast =
      row.showTurnout || limit !== null
        ? await tx.participation.count({ where: { organizationId: found.organizationId, eventId: found.id } })
        : 0;
    const turnout = row.showTurnout ? cast : null;
    // The size of the voter list, for turnout as a share of it: only where the organizer shows turnout.
    const electorate =
      row.showTurnout && (row.access === "list" || row.access === "code")
        ? await tx.voter.count({ where: { organizationId: found.organizationId, eventId: found.id } })
        : null;
    return {
      organizationId: found.organizationId,
      id: row.id,
      slug: row.slug,
      name: row.name,
      summary: row.summary,
      description: row.description,
      state: row.state as EventState,
      opensAt: row.opensAt,
      closesAt: row.closesAt,
      access: row.access as AccessMode,
      allowedDomains: row.allowedDomains,
      resultsVisibility: row.resultsVisibility as ResultsVisibility,
      sealed: row.sealedAt !== null,
      page: parsePage(row.page),
      turnout,
      electorate,
      /** No further ballot can be accepted under the organization's plan. */
      full: limit !== null && cast >= limit,
      // Withdrawn choices are not part of what the public is asked to choose between.
      contests: contests.map((c) => ({ ...c, options: c.options.filter((o) => !o.withdrawn) })),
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

export type PublicEvent = NonNullable<Awaited<ReturnType<typeof getPublicEvent>>>;

/** Whether this signed-in person is allowed, and whether they have already voted. Not used for access codes. */
export async function getVoterStanding(
  event: Pick<PublicEvent, "organizationId" | "id" | "access" | "allowedDomains">,
  user: { id: string; email: string },
): Promise<{ eligible: boolean; voted: boolean }> {
  const organizationId = event.organizationId;
  const email = user.email.toLowerCase();
  return withPublic(organizationId, async (tx) => {
    let key = `user:${user.id}`;
    let eligible = event.access === "account";
    if (event.access === "domain")
      eligible = event.allowedDomains.some((domain) => email.split("@")[1] === domain.toLowerCase());
    if (event.access === "list") {
      const voter = await tx.voter.findFirst({
        where: { organizationId, eventId: event.id, email },
        select: { id: true },
      });
      eligible = voter !== null;
      if (voter) key = `voter:${voter.id}`;
    }
    const voted = await tx.participation.findFirst({
      where: { organizationId, eventId: event.id, voterKey: key },
      select: { id: true },
    });
    return { eligible, voted: voted !== null };
  });
}

/** Whether a code belongs to the event and is still unused. */
export async function getCodeStanding(
  organizationId: string,
  eventId: string,
  codeHash: string,
): Promise<"ok" | "unknown" | "used"> {
  return withPublic(organizationId, async (tx) => {
    const voter = await tx.voter.findFirst({
      where: { organizationId, eventId, codeHash },
      select: { _count: { select: { participations: true } } },
    });
    if (!voter) return "unknown";
    return voter._count.participations > 0 ? "used" : "ok";
  });
}

/** Writes the ballot through the one database function that may. Returns its answer. */
export async function writeBallot(input: {
  organizationId: string;
  eventId: string;
  userId: string | null;
  email: string | null;
  codeHash: string | null;
  receiptHash: string;
  selections: unknown;
}): Promise<string> {
  return withPublic(input.organizationId, async (tx) => {
    const rows = await tx.$queryRaw<{ outcome: string }[]>`
      SELECT cast_ballot(
        ${input.eventId}::uuid, ${input.userId}::uuid, ${input.email}, ${input.codeHash},
        ${input.receiptHash}, ${JSON.stringify(input.selections)}::jsonb
      ) AS outcome`;
    return rows[0]?.outcome ?? "not_found";
  });
}

/** Whether the ballot behind a receipt is in the box. It says nothing about the choices on it. */
export async function hasReceipt(organizationId: string, eventId: string, receiptHash: string): Promise<boolean> {
  return withPublic(organizationId, async (tx) => {
    const row = await tx.ballot.findFirst({
      where: { organizationId, eventId, receiptHash },
      select: { id: true },
    });
    return row !== null;
  });
}

/**
 * Adds one to today's count of an event's page or ballot being opened, for the platform's journey funnel. A total per
 * day, never who or when (see the insights migration). Never fails a page: a lost count is better than an error.
 */
export async function countFunnelStep(eventId: string, step: "page" | "ballot"): Promise<void> {
  try {
    await withSystem((tx) => tx.$executeRaw`SELECT count_funnel_step(${eventId}::uuid, ${step})`);
  } catch {
    // Counting is best effort.
  }
}

/**
 * Keeps a voter's name and Google photo, so their organization's "Who voted" list can show them. Only the profile row:
 * nothing about the ballot. Best effort, like the journey counts.
 */
export async function rememberVoterProfile(voter: {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
}): Promise<void> {
  try {
    const avatarUrl =
      voter.avatarUrl && voter.avatarUrl.startsWith("https://") && voter.avatarUrl.length <= 600
        ? voter.avatarUrl
        : null;
    const fullName = voter.name?.trim() || null;
    await withUser(voter.id, (tx) =>
      tx.user.upsert({
        where: { id: voter.id },
        update: { fullName, ...(avatarUrl ? { avatarUrl } : {}) },
        create: { id: voter.id, email: voter.email.toLowerCase(), fullName, avatarUrl },
      }),
    );
  } catch {
    // A missing name never stops a vote.
  }
}
