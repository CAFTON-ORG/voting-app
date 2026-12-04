import "server-only";

import { pageWindow, type Page } from "@/lib/pagination";
import type { TableParams } from "@/lib/table-params";
import { zonedToDate } from "@/lib/time-zone";

import { parsePage } from "../rules/page";
import { withTenant } from "@/server/tenant";
import type { TenantContext, Tx } from "@/server/tenant-context";

import type {
  AccessMode,
  EventDetail,
  EventState,
  EventSummary,
  Method,
  PassRule,
  ResultsVisibility,
} from "../types/core";

/** Opens and closes whatever is due. With an id, only that event; the database seals what it closes. */
export async function advanceEvents(tx: Tx, eventId: string | null = null): Promise<void> {
  await tx.$executeRaw`SELECT advance_events(${eventId}::uuid)`;
}

export async function countOpenEvents(ctx: TenantContext): Promise<number> {
  return withTenant(ctx, (tx) =>
    tx.event.count({
      where: { organizationId: ctx.organizationId, deletedAt: null, state: { in: ["open", "paused"] } },
    }),
  );
}

const summarySelect = {
  id: true,
  slug: true,
  name: true,
  summary: true,
  state: true,
  opensAt: true,
  closesAt: true,
  access: true,
  archivedAt: true,
  createdAt: true,
  template: true,
  page: true,
  _count: { select: { contests: true, voters: true } },
} as const;

type SummaryRow = {
  id: string;
  slug: string;
  name: string;
  summary: string;
  state: string;
  opensAt: Date | null;
  closesAt: Date | null;
  access: string;
  archivedAt: Date | null;
  createdAt: Date;
  template: string;
  page: unknown;
  _count: { contests: number; voters: number };
};

const toSummary = ({ archivedAt, state, access, _count, page, ...row }: SummaryRow, ballots: number): EventSummary => ({
  ...row,
  theme: parsePage(page).theme,
  cover: parsePage(page).cover,
  state: state as EventState,
  access: access as AccessMode,
  archived: archivedAt !== null,
  ballots,
  questions: _count.contests,
  voters: _count.voters,
});

/** One grouped count instead of one query per event. */
async function turnoutOf(tx: Tx, organizationId: string, eventIds: string[]): Promise<Map<string, number>> {
  if (eventIds.length === 0) return new Map();
  const rows = await tx.participation.groupBy({
    by: ["eventId"],
    where: { organizationId, eventId: { in: eventIds } },
    _count: { _all: true },
  });
  return new Map(rows.map((r) => [r.eventId, r._count._all]));
}

export async function listEventsPage(ctx: TenantContext, params: TableParams): Promise<Page<EventSummary>> {
  const needle = params.q.trim();
  const where = {
    organizationId: ctx.organizationId,
    deletedAt: null,
    archivedAt: params.filters.view === "archived" ? { not: null } : null,
    ...(params.filters.state ? { state: params.filters.state } : {}),
    ...(needle ? { name: { contains: needle, mode: "insensitive" as const } } : {}),
  };
  const orderBy =
    params.sort === "name"
      ? { name: params.dir }
      : params.sort === "closes"
        ? { closesAt: { sort: params.dir, nulls: "last" as const } }
        : { createdAt: params.dir };
  return withTenant(ctx, async (tx) => {
    await advanceEvents(tx);
    const total = await tx.event.count({ where });
    const window = pageWindow(total, params.page, params.pageSize);
    const rows = await tx.event.findMany({
      where,
      select: summarySelect,
      orderBy,
      skip: window.skip,
      take: window.take,
    });
    const turnout = await turnoutOf(
      tx,
      ctx.organizationId,
      rows.map((r) => r.id),
    );
    return {
      items: rows.map((r) => toSummary(r, turnout.get(r.id) ?? 0)),
      total,
      page: window.page,
      pageSize: window.pageSize,
      pageCount: window.pageCount,
    };
  });
}

/** The last `count` calendar days in a time zone, oldest first, as YYYY-MM-DD. */
function lastDays(count: number, timeZone: string, now = Date.now()) {
  const format = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  return Array.from({ length: count }, (_, i) => format.format(new Date(now - (count - 1 - i) * 86_400_000)));
}

export async function getDashboard(ctx: TenantContext, timeZone = "Asia/Manila") {
  // The first moment of this month where the organization is.
  const monthStart = zonedToDate(`${lastDays(1, timeZone)[0].slice(0, 7)}-01T00:00`, timeZone);
  return withTenant(ctx, async (tx) => {
    await advanceEvents(tx);
    const base = { organizationId: ctx.organizationId, deletedAt: null, archivedAt: null };
    const openEvents = await tx.event.count({ where: { ...base, state: { in: ["open", "paused"] } } });
    const upcomingEvents = await tx.event.count({ where: { ...base, state: { in: ["draft", "scheduled"] } } });
    const ballotsThisMonth = await tx.participation.count({
      where: { organizationId: ctx.organizationId, votedAt: { gte: monthStart } },
    });
    const voters = await tx.voter.count({ where: { organizationId: ctx.organizationId, event: { deletedAt: null } } });
    // Listed voters who have voted: a participation tied to a voter row. Counts only, never who voted how.
    const listedVoted = await tx.participation.count({
      where: { organizationId: ctx.organizationId, voterId: { not: null }, event: { deletedAt: null } },
    });
    const byState = await tx.event.groupBy({ by: ["state"], where: base, _count: { _all: true } });
    const rows = await tx.event.findMany({
      where: base,
      select: summarySelect,
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    const turnout = await turnoutOf(
      tx,
      ctx.organizationId,
      rows.map((r) => r.id),
    );
    const events = rows.map((r) => toSummary(r, turnout.get(r.id) ?? 0));
    // Ballots per day in the organization's own time zone. Only counts: never who, and never which choice.
    const days = await tx.$queryRaw<{ day: string; ballots: number }[]>`
      SELECT to_char(voted_at AT TIME ZONE ${timeZone}, 'YYYY-MM-DD') AS day, count(*)::int AS ballots
        FROM participations
       WHERE organization_id = ${ctx.organizationId}::uuid AND voted_at > now() - interval '29 days'
       GROUP BY 1`;
    const perDay = (day: string) => days.find((d) => d.day === day)?.ballots ?? 0;
    const fourWeeks = lastDays(28, timeZone);
    return {
      daily: fourWeeks.slice(14).map((day) => ({ day, ballots: perDay(day) })),
      /** Ballots in the 14 days before `daily`, to say how the last two weeks compare. */
      previousBallots: fourWeeks.slice(0, 14).reduce((n, day) => n + perDay(day), 0),
      /** The same 14 days before, day by day, for drawing the two periods against each other. */
      previousDaily: fourWeeks.slice(0, 14).map((day) => ({ day, ballots: perDay(day) })),
      stats: { openEvents, upcomingEvents, ballotsThisMonth, voters, listedVoted },
      byState: Object.fromEntries(byState.map((row) => [row.state, row._count._all])) as Partial<
        Record<EventState, number>
      >,
      live: events.filter((e) => e.state === "open" || e.state === "paused"),
      upcoming: events
        .filter((e) => e.state === "draft" || e.state === "scheduled")
        .sort((a, b) => (a.opensAt?.getTime() ?? Infinity) - (b.opensAt?.getTime() ?? Infinity))
        .slice(0, 5),
      ended: events.filter((e) => e.state === "closed" || e.state === "finalized").slice(0, 5),
      total: events.length,
    };
  });
}

export async function loadContests(tx: Tx, organizationId: string, eventId: string) {
  const rows = await tx.contest.findMany({
    where: { organizationId, eventId },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    include: { options: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] } },
  });
  return rows.map((c) => ({
    id: c.id,
    title: c.title,
    description: c.description,
    method: c.method as Method,
    minChoices: c.minChoices,
    maxChoices: c.maxChoices,
    maxScore: c.maxScore,
    allowAbstain: c.allowAbstain,
    passRule: c.passRule as PassRule,
    options: c.options.map((o, index) => ({
      id: o.id,
      number: index + 1,
      name: o.name,
      subtitle: o.subtitle,
      description: o.description,
      imagePath: o.imagePath,
      withdrawn: o.withdrawnAt !== null,
    })),
  }));
}

export type EventWorkspace = EventDetail & {
  voterCount: number;
  /** Of those listed, how many can vote under the event's kind of access. */
  usableVoters: number;
  ballots: number;
  /** Nominations filed, and how many of them still wait for a decision. */
  nominations: number;
  pendingNominations: number;
};

/** Listed voters who hold what this kind of access needs: an address for a voter list, a code for access codes. */
export const countUsableVoters = (tx: Tx, organizationId: string, eventId: string, access: string) =>
  tx.voter.count({
    where: {
      organizationId,
      eventId,
      ...(access === "code" ? { codeHash: { not: null } } : { email: { not: null } }),
    },
  });

/** Everything one event's screens need, after opening or closing it if its time has come. */
export async function getEvent(ctx: TenantContext, eventId: string): Promise<EventWorkspace | null> {
  return withTenant(ctx, async (tx) => {
    await advanceEvents(tx, eventId);
    const row = await tx.event.findFirst({
      where: { organizationId: ctx.organizationId, id: eventId, deletedAt: null },
    });
    if (!row) return null;
    const contests = await loadContests(tx, ctx.organizationId, eventId);
    const voterCount = await tx.voter.count({ where: { organizationId: ctx.organizationId, eventId } });
    const ballots = await tx.participation.count({ where: { organizationId: ctx.organizationId, eventId } });
    const usableVoters = await countUsableVoters(tx, ctx.organizationId, eventId, row.access);
    const filed = await tx.nomination.groupBy({
      by: ["status"],
      where: { organizationId: ctx.organizationId, eventId },
      _count: { _all: true },
    });
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      summary: row.summary,
      description: row.description,
      template: row.template,
      state: row.state as EventState,
      opensAt: row.opensAt,
      closesAt: row.closesAt,
      access: row.access as AccessMode,
      allowedDomains: row.allowedDomains,
      resultsVisibility: row.resultsVisibility as ResultsVisibility,
      showTurnout: row.showTurnout,
      quorum: row.quorum,
      votersErasedAt: row.votersErasedAt,
      nominationsOpen: row.nominationsOpen,
      nominationsCloseAt: row.nominationsCloseAt,
      nominations: filed.reduce((sum, group) => sum + group._count._all, 0),
      pendingNominations: filed.find((group) => group.status === "pending")?._count._all ?? 0,
      page: row.page,
      sealedAt: row.sealedAt,
      finalizedAt: row.finalizedAt,
      archived: row.archivedAt !== null,
      createdAt: row.createdAt,
      contests,
      voterCount,
      usableVoters,
      ballots,
    };
  });
}

/** Events for a picker, newest first. */
export async function listEventNames(ctx: TenantContext): Promise<{ id: string; name: string }[]> {
  return withTenant(ctx, (tx) =>
    tx.event.findMany({
      where: { organizationId: ctx.organizationId, deletedAt: null },
      select: { id: true, name: true },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
  );
}

/** The event row, locked until the transaction ends, so two changes to it happen one after the other. */
export async function lockEvent(tx: Tx, organizationId: string, eventId: string) {
  await tx.$queryRaw`SELECT id FROM events
    WHERE organization_id = ${organizationId}::uuid AND id = ${eventId}::uuid FOR UPDATE`;
  return tx.event.findFirst({ where: { organizationId, id: eventId, deletedAt: null } });
}

export interface BallotTimeline {
  /** Hours for a vote of two days or less, days for a longer one. */
  unit: "hour" | "day";
  /** Ballots per hour or day from the first ballot to the last, gaps included, in the organization's time zone. */
  points: { at: string; ballots: number }[];
  /** The busiest hour or day, if anyone voted. */
  peak: { at: string; ballots: number } | null;
}

/**
 * How ballots came in over an event's voting: counts of participations per hour or day. Counts only: participations
 * hold who voted, never how, and ballots carry no time at all.
 */
export async function getBallotTimeline(
  ctx: TenantContext,
  eventId: string,
  timeZone: string,
): Promise<BallotTimeline> {
  return withTenant(ctx, async (tx) => {
    const span = await tx.$queryRaw<{ first: Date | null; last: Date | null }[]>`
      SELECT min(voted_at) AS first, max(voted_at) AS last FROM participations
       WHERE organization_id = ${ctx.organizationId}::uuid AND event_id = ${eventId}::uuid`;
    const { first, last } = span[0] ?? { first: null, last: null };
    if (!first || !last) return { unit: "hour", points: [], peak: null };
    const unit = last.getTime() - first.getTime() <= 48 * 3_600_000 ? "hour" : "day";
    const rows = await tx.$queryRaw<{ at: string; ballots: number }[]>`
      SELECT to_char(g, ${unit === "hour" ? 'YYYY-MM-DD"T"HH24:00' : "YYYY-MM-DD"}) AS at,
             (SELECT count(*)::int FROM participations p
               WHERE p.organization_id = ${ctx.organizationId}::uuid AND p.event_id = ${eventId}::uuid
                 AND date_trunc(${unit}, p.voted_at AT TIME ZONE ${timeZone}) = g) AS ballots
        FROM generate_series(
               date_trunc(${unit}, ${first}::timestamptz AT TIME ZONE ${timeZone}),
               date_trunc(${unit}, ${last}::timestamptz AT TIME ZONE ${timeZone}),
               ${unit === "hour" ? "1 hour" : "1 day"}::interval) g
       ORDER BY g`;
    const peak = rows.reduce<BallotTimeline["peak"]>((best, r) => (!best || r.ballots > best.ballots ? r : best), null);
    return { unit, points: rows, peak };
  });
}

/**
 * Ballots per day for several events at once, from each one's first ballot to its last (at most the last 30 days of
 * it), for the small trend on event cards. Counts only, in the organization's time zone.
 */
export async function listBallotActivity(
  ctx: TenantContext,
  eventIds: string[],
  timeZone: string,
): Promise<Record<string, { day: string; ballots: number }[]>> {
  if (eventIds.length === 0) return {};
  return withTenant(ctx, async (tx) => {
    const rows = await tx.$queryRaw<{ event_id: string; day: string; ballots: number }[]>`
      SELECT p.event_id::text AS event_id, to_char(p.voted_at AT TIME ZONE ${timeZone}, 'YYYY-MM-DD') AS day,
             count(*)::int AS ballots
        FROM participations p
       WHERE p.organization_id = ${ctx.organizationId}::uuid AND p.event_id = ANY (${eventIds}::uuid[])
       GROUP BY 1, 2
       ORDER BY 1, 2`;
    const byEvent: Record<string, { day: string; ballots: number }[]> = {};
    for (const row of rows) (byEvent[row.event_id] ??= []).push({ day: row.day, ballots: row.ballots });
    // Fill the quiet days between the first and the last, so the line shows lulls; keep the last 30 days of it.
    for (const [id, days] of Object.entries(byEvent)) {
      const filled: { day: string; ballots: number }[] = [];
      const first = new Date(`${days[0].day}T00:00:00Z`).getTime();
      const last = new Date(`${days.at(-1)!.day}T00:00:00Z`).getTime();
      for (let t = Math.max(first, last - 29 * 86_400_000); t <= last; t += 86_400_000) {
        const day = new Date(t).toISOString().slice(0, 10);
        filled.push({ day, ballots: days.find((d) => d.day === day)?.ballots ?? 0 });
      }
      byEvent[id] = filled;
    }
    return byEvent;
  });
}
