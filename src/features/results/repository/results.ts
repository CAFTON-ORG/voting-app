import "server-only";

import { loadContests } from "@/features/events/repository/events";
import { decideMotion, quorumOf } from "@/features/events/rules/pass";
import { withPublic, withTenant } from "@/server/tenant";
import type { TenantContext, Tx } from "@/server/tenant-context";

import { tallyContest } from "../rules/tally";

async function compute(tx: Tx, organizationId: string, eventId: string) {
  const contests = await loadContests(tx, organizationId, eventId);
  const selections = await tx.ballotSelection.findMany({
    where: { organizationId, eventId },
    select: { ballotId: true, contestId: true, optionId: true, rank: true, score: true },
  });
  const ballots = await tx.ballot.count({ where: { organizationId, eventId } });
  const event = await tx.event.findFirst({ where: { organizationId, id: eventId }, select: { quorum: true } });
  const quorum = quorumOf(event?.quorum ?? null, ballots);
  const byContest = new Map<string, typeof selections>();
  for (const selection of selections) {
    const list = byContest.get(selection.contestId);
    if (list) list.push(selection);
    else byContest.set(selection.contestId, [selection]);
  }
  return {
    ballots,
    quorum,
    contests: contests.map((contest) => {
      const result = tallyContest(contest, contest.options, byContest.get(contest.id) ?? []);
      // The first choice is the one that has to carry; the second is the answer against it.
      const [inFavour, against] = contest.options;
      const votesFor = (id: string | undefined) => result.options.find((o) => o.id === id)?.votes ?? 0;
      const motion =
        contest.method === "yes_no" && contest.passRule !== "none" && inFavour
          ? decideMotion(contest.passRule, inFavour.name, votesFor(inFavour.id), votesFor(against?.id), quorum)
          : null;
      return {
        id: contest.id,
        title: contest.title,
        method: contest.method,
        maxChoices: contest.maxChoices,
        maxScore: contest.maxScore,
        images: Object.fromEntries(contest.options.map((o) => [o.id, o.imagePath])),
        result,
        motion,
      };
    }),
  };
}

export type EventResults = Awaited<ReturnType<typeof compute>>;

/** For the team, and only once voting has ended: returns null while ballots can still arrive. */
export async function getResults(ctx: TenantContext, eventId: string): Promise<EventResults | null> {
  return withTenant(ctx, async (tx) => {
    const ended = await tx.event.findFirst({
      where: { organizationId: ctx.organizationId, id: eventId, state: { in: ["closed", "finalized"] } },
      select: { id: true },
    });
    return ended ? compute(tx, ctx.organizationId, eventId) : null;
  });
}

/**
 * For the public pages, only once results are final. The caller decides whether this visitor is one the event's
 * visibility setting allows.
 */
export async function getPublishedResults(organizationId: string, eventId: string): Promise<EventResults | null> {
  return withPublic(organizationId, async (tx) => {
    const final = await tx.event.findFirst({
      where: { organizationId, id: eventId, state: "finalized", resultsVisibility: { not: "private" } },
      select: { id: true },
    });
    return final ? compute(tx, organizationId, eventId) : null;
  });
}

export interface TurnoutRow {
  id: string;
  name: string;
  slug: string;
  state: string;
  closesAt: Date | null;
  access: string;
  ballots: number;
  listed: number;
}

/** How many voted in each event, against the size of its voter list where there is one. */
export async function listTurnout(ctx: TenantContext): Promise<TurnoutRow[]> {
  return withTenant(ctx, async (tx) => {
    const rows = await tx.event.findMany({
      where: { organizationId: ctx.organizationId, deletedAt: null, state: { not: "draft" } },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        name: true,
        slug: true,
        state: true,
        closesAt: true,
        access: true,
        _count: { select: { participations: true, voters: true } },
      },
    });
    return rows.map(({ _count, ...row }) => ({ ...row, ballots: _count.participations, listed: _count.voters }));
  });
}

/** Ballots per voter group, for events with a grouped voter list. Groups under five are folded together. */
export async function listGroupTurnout(ctx: TenantContext, eventId: string) {
  return withTenant(ctx, async (tx) => {
    const voters = await tx.voter.findMany({
      where: { organizationId: ctx.organizationId, eventId },
      select: { groupLabel: true, _count: { select: { participations: true } } },
    });
    const groups = new Map<string, { listed: number; voted: number }>();
    for (const voter of voters) {
      const key = voter.groupLabel || "No group";
      const entry = groups.get(key) ?? { listed: 0, voted: 0 };
      entry.listed += 1;
      entry.voted += voter._count.participations > 0 ? 1 : 0;
      groups.set(key, entry);
    }
    const out: { group: string; listed: number; voted: number }[] = [];
    const small = { group: "Smaller groups", listed: 0, voted: 0 };
    for (const [group, value] of groups) {
      if (value.listed >= 5) out.push({ group, ...value });
      else {
        small.listed += value.listed;
        small.voted += value.voted;
      }
    }
    if (small.listed > 0) out.push(small);
    return out.sort((a, b) => b.listed - a.listed);
  });
}

/** The changes of state an election record lists, in the order they happened. */
const RECORDED = [
  "event.scheduled",
  "event.rescheduled",
  "event.opened",
  "event.paused",
  "event.resumed",
  "event.closed",
  "event.reopened",
  "event.sealed",
  "event.finalized",
];

export interface RecordEntry {
  action: string;
  at: Date;
  /** Why, where a person had to say: reopening, or moving the closing time. */
  reason: string | null;
}

/** What the printed record needs beside the count: how the vote was run. Names of voters are not part of it. */
export async function getElectionRecord(
  ctx: TenantContext,
  eventId: string,
): Promise<{ listed: number; voted: number; history: RecordEntry[] }> {
  return withTenant(ctx, async (tx) => {
    const where = { organizationId: ctx.organizationId, eventId };
    const listed = await tx.voter.count({ where });
    const voted = await tx.participation.count({ where });
    const rows = await tx.auditEvent.findMany({
      where: { organizationId: ctx.organizationId, entityId: eventId, action: { in: RECORDED } },
      orderBy: { createdAt: "asc" },
      select: { action: true, createdAt: true, data: true },
      take: 500,
    });
    return {
      listed,
      voted,
      history: rows.map((row) => {
        const reason = (row.data as { reason?: unknown } | null)?.reason;
        return { action: row.action, at: row.createdAt, reason: typeof reason === "string" ? reason : null };
      }),
    };
  });
}
