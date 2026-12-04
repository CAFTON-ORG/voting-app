import "server-only";

import { cache } from "react";

import { advanceEvents } from "@/features/events/repository/events";
import { planAllows } from "@/features/plans/rules/features";
import { planOf } from "@/features/plans/rules/plans";
import type { EventState } from "@/features/events/types/core";
import { publicMediaUrl } from "@/lib/storage";
import { withPublic, withPublicSlug, withTenant } from "@/server/tenant";
import type { TenantContext } from "@/server/tenant-context";

import { parsePage } from "@/features/events/rules/page";

import { parseSite } from "../rules/site";

export async function getSiteSettings(ctx: TenantContext) {
  return withTenant(ctx, async (tx) => {
    const row = await tx.organization.findFirst({ where: { id: ctx.organizationId }, select: { site: true } });
    return parseSite(row?.site);
  });
}

const SLUG = /^[a-z0-9-]{3,40}$/;

/** An organization's public website: who they are, and their votes that are not drafts. */
export const getPublicSite = cache(async (slug: string) => {
  if (!SLUG.test(slug)) return null;
  const found = await withPublicSlug(slug, (tx) =>
    tx.organization.findFirst({ where: { slug, deletedAt: null, suspendedAt: null }, select: { id: true } }),
  );
  if (!found) return null;
  return withPublic(found.id, async (tx) => {
    await advanceEvents(tx);
    const organization = await tx.organization.findFirst({
      where: { id: found.id },
      select: { name: true, slug: true, plan: true, site: true, logoPath: true, logoUpdatedAt: true, timeZone: true },
    });
    if (!organization) return null;
    const now = new Date();
    // A draft is private, except while the organizer is taking nominations for it.
    const takingNames = {
      state: "draft",
      nominationsOpen: true,
      access: { not: "code" },
      OR: [{ nominationsCloseAt: null }, { nominationsCloseAt: { gt: now } }],
    };
    const events = await tx.event.findMany({
      where: {
        organizationId: found.id,
        deletedAt: null,
        archivedAt: null,
        AND: [{ OR: [{ state: { not: "draft" } }, takingNames] }],
      },
      select: {
        id: true,
        slug: true,
        name: true,
        summary: true,
        showTurnout: true,
        resultsVisibility: true,
        state: true,
        opensAt: true,
        closesAt: true,
        nominationsCloseAt: true,
        page: true,
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    const shown = events.filter((e) => e.showTurnout).map((e) => e.id);
    const counts = shown.length
      ? await tx.participation.groupBy({
          by: ["eventId"],
          where: { organizationId: found.id, eventId: { in: shown } },
          _count: { _all: true },
        })
      : [];
    const ballots = new Map(counts.map((c) => [c.eventId, c._count._all]));
    return {
      name: organization.name,
      slug: organization.slug,
      timeZone: organization.timeZone,
      // When this was read, for "3 days left" on the page without reading the clock while drawing it.
      readAt: Date.now(),
      logoUrl: publicMediaUrl(organization.logoPath, organization.logoUpdatedAt?.getTime()),
      poweredBy: !planAllows(planOf(organization.plan), "remove_branding"),
      site: parseSite(organization.site),
      events: events.map(({ page, id, showTurnout, resultsVisibility, ...e }) => ({
        ...e,
        // Results anyone may open: final, and not kept to the team.
        resultsPublic: e.state === "finalized" && resultsVisibility === "public",
        state: e.state as EventState,
        theme: parsePage(page).theme,
        cover: parsePage(page).cover,
        // Ballots cast, only where the organizer chose to show turnout.
        ballots: showTurnout ? (ballots.get(id) ?? 0) : null,
      })),
    };
  });
});
