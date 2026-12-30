import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { getEvent } from "@/features/events/repository/events";
import { runCommand, setSchedule } from "@/features/events/services/events";
import { getPublishedResults, getResults } from "@/features/results/repository/results";
import { hashCode, newReceipt } from "@/features/voters/services/codes";

import { state, tenantMock, twoTenants } from "../../../../test/mock-tenant";
import { startTestDatabase, type TestTenant } from "../../../../test/test-database";
import { ballotFor, buildEvent, open } from "../../../../test/voting-fixture";

vi.mock("@/server/tenant", async () => (await import("../../../../test/mock-tenant")).tenantMock);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));
void tenantMock;

import {
  countFunnelStep,
  getCodeStanding,
  rememberVoterProfile,
  getPublicEvent,
  getVoterStanding,
  hasReceipt,
  writeBallot,
} from "./public";

let a: TestTenant;
let b: TestTenant;

beforeAll(async () => {
  state.db = await startTestDatabase();
  ({ a, b } = await twoTenants());
}, 90_000);
afterAll(() => state.db?.stop());

type Event = Awaited<ReturnType<typeof buildEvent>>;

function vote(event: Event, selections: unknown, who: { userId?: string; email?: string; code?: string } = {}) {
  const userId = who.code ? null : (who.userId ?? randomUUID());
  const receipt = newReceipt();
  return writeBallot({
    organizationId: a.organizationId,
    eventId: event.eventId,
    userId,
    email: who.code ? null : (who.email ?? `${userId!.slice(0, 8)}@school.edu`),
    codeHash: who.code ? hashCode(event.eventId, who.code) : null,
    receiptHash: hashCode(event.eventId, receipt),
    selections,
  }).then((outcome) => ({ outcome, receipt }));
}

describe("casting", () => {
  let event: Event;
  beforeAll(async () => {
    event = await buildEvent(a);
  });

  it("hides a draft from the public and refuses ballots before voting opens", async () => {
    expect(await getPublicEvent(event.slug)).toBeNull();
    expect((await vote(event, ballotFor(event.contests))).outcome).toBe("not_open");
    await open(a, event.eventId);
    expect(await getPublicEvent(event.slug)).toMatchObject({ state: "open" });
  });

  it("accepts one ballot per account and keeps its receipt", async () => {
    const userId = randomUUID();
    const first = await vote(event, ballotFor(event.contests), { userId });
    expect(first.outcome).toBe("ok");
    expect((await vote(event, ballotFor(event.contests), { userId })).outcome).toBe("already_voted");
    expect(await hasReceipt(a.organizationId, event.eventId, hashCode(event.eventId, first.receipt))).toBe(true);
    expect(await hasReceipt(a.organizationId, event.eventId, hashCode(event.eventId, newReceipt()))).toBe(false);
    expect(await getVoterStanding((await getPublicEvent(event.slug))!, { id: userId, email: "x@school.edu" })).toEqual({
      eligible: true,
      voted: true,
    });
  });

  it("refuses an incomplete or impossible ballot, writing nothing", async () => {
    const [single, multiple, yesNo, ranked, score] = event.contests;
    const good = ballotFor(event.contests);
    const without = (id: string) => good.filter((s) => s.contestId !== id);
    const bad = [
      without(single.id),
      [...good, { contestId: single.id, optionId: single.options[1].id }],
      [...without(single.id), { contestId: single.id, optionId: multiple.options[0].id }],
      [...without(single.id), { contestId: single.id, optionId: null }],
      [...without(multiple.id), ...multiple.options.map((o) => ({ contestId: multiple.id, optionId: o.id }))],
      [...without(yesNo.id), { contestId: randomUUID(), optionId: yesNo.options[0].id }],
      [...without(ranked.id), { contestId: ranked.id, optionId: ranked.options[0].id, rank: 2 }],
      [...without(score.id), { contestId: score.id, optionId: score.options[0].id, score: 9 }],
    ];
    const userId = randomUUID();
    for (const [index, selections] of bad.entries())
      expect((await vote(event, selections, { userId })).outcome, `case ${index}`).toBe("invalid_ballot");
    // None of those used up the person's one ballot.
    const abstaining = [...without(yesNo.id), { contestId: yesNo.id, optionId: null }];
    expect((await vote(event, abstaining, { userId })).outcome).toBe("ok");
  });

  it("locks the ballot once open, but lets a choice be withdrawn", async () => {
    const contest = event.contests[0];
    const where = { organizationId: a.organizationId, contestId: contest.id, id: contest.options[2].id };
    await expect(
      state.db.withTenant(a, (tx) => tx.option.updateMany({ where, data: { name: "Changed" } })),
    ).rejects.toThrow(/locked/);
    await expect(state.db.withTenant(a, (tx) => tx.option.deleteMany({ where }))).rejects.toThrow(/locked/);
    await expect(
      state.db.withTenant(a, (tx) => tx.event.updateMany({ where: { id: event.eventId }, data: { access: "code" } })),
    ).rejects.toThrow(/locked/);
    await state.db.withTenant(a, (tx) => tx.option.updateMany({ where, data: { withdrawnAt: new Date() } }));
    expect((await vote(event, ballotFor(await event.read(), 2))).outcome).toBe("ok");
    const stale = ballotFor(event.contests, 0).map((s) =>
      s.contestId === contest.id ? { ...s, optionId: contest.options[2].id } : s,
    );
    expect((await vote(event, stale)).outcome).toBe("invalid_ballot");
  });

  it("never lets the application role edit or remove a ballot", async () => {
    await expect(state.db.withTenant(a, (tx) => tx.ballot.deleteMany({}))).rejects.toThrow();
    await expect(
      state.db.withTenant(a, (tx) => tx.ballotSelection.updateMany({ data: { score: 1 } })),
    ).rejects.toThrow();
  });

  it("keeps another organization out", async () => {
    expect(await getEvent(b, event.eventId)).toBeNull();
    expect(await state.db.withTenant(b, (tx) => tx.ballot.count())).toBe(0);
    expect(await getResults(b, event.eventId)).toBeNull();
    const outcome = await writeBallot({
      organizationId: b.organizationId,
      eventId: event.eventId,
      userId: randomUUID(),
      email: "x@school.edu",
      codeHash: null,
      receiptHash: "other",
      selections: ballotFor(event.contests),
    });
    expect(outcome).toBe("not_found");
  });

  it("hides counts while open, then seals ballots so they cannot be linked to voters", async () => {
    expect(await getResults(a, event.eventId)).toBeNull();
    const linked = () =>
      state.db.client.$queryRaw<{ n: number }[]>`
        SELECT count(*)::int AS n FROM participations p
          JOIN ballot_selections s ON s.xmin::text = p.xmin::text
         WHERE p.event_id = ${event.eventId}::uuid`;
    // While voting is open the transaction id does connect them: this is the documented limit.
    expect((await linked())[0].n).toBeGreaterThan(0);

    const receipt = (await vote(event, ballotFor(await event.read()))).receipt;
    const before = await state.db.client.ballot.findMany({ where: { eventId: event.eventId } });
    await runCommand(a, event.eventId, "close");
    const after = await state.db.client.ballot.findMany({ where: { eventId: event.eventId } });

    expect((await linked())[0].n).toBe(0);
    expect(after.map((x) => x.receiptHash).sort()).toEqual(before.map((x) => x.receiptHash).sort());
    expect(after.some((x) => before.some((y) => y.id === x.id))).toBe(false);
    expect(await hasReceipt(a.organizationId, event.eventId, hashCode(event.eventId, receipt))).toBe(true);
    expect((await vote(event, ballotFor(await event.read()))).outcome).toBe("not_open");

    const results = (await getResults(a, event.eventId))!;
    expect(results.ballots).toBe(after.length);
    expect(results.contests[0].result.answered).toBe(after.length);
  });

  it("publishes results only once final and only when visibility allows, and then cannot be reopened", async () => {
    expect(await getPublishedResults(a.organizationId, event.eventId)).toBeNull();
    await state.db.withTenant(a, (tx) =>
      tx.event.updateMany({ where: { id: event.eventId }, data: { resultsVisibility: "public" } }),
    );
    expect(await getPublishedResults(a.organizationId, event.eventId)).toBeNull();
    await runCommand(a, event.eventId, "finalize");
    expect(await getPublishedResults(a.organizationId, event.eventId)).not.toBeNull();
    await expect(
      runCommand(a, event.eventId, "reopen", { reason: "Too late now", closesAt: new Date(Date.now() + 60_000) }),
    ).rejects.toThrow();
    await expect(
      state.db.withTenant(a, (tx) => tx.event.updateMany({ where: { id: event.eventId }, data: { state: "open" } })),
    ).rejects.toThrow(/cannot go/);
  });
});

describe("eligibility", () => {
  it("holds a domain event to its domains and a listed event to its list", async () => {
    const domain = await buildEvent(a);
    await state.db.withTenant(a, (tx) =>
      tx.event.updateMany({
        where: { id: domain.eventId },
        data: { access: "domain", allowedDomains: ["school.edu"] },
      }),
    );
    await open(a, domain.eventId);
    expect((await vote(domain, ballotFor(domain.contests), { email: "x@evil-school.edu" })).outcome).toBe(
      "not_eligible",
    );
    expect((await vote(domain, ballotFor(domain.contests), { email: "x@sub.school.edu" })).outcome).toBe(
      "not_eligible",
    );
    expect((await vote(domain, ballotFor(domain.contests), { email: "x@gmail.com" })).outcome).toBe("not_eligible");
    const member = randomUUID();
    expect((await vote(domain, ballotFor(domain.contests), { userId: member, email: "x@School.edu" })).outcome).toBe(
      "ok",
    );
    // One ballot per account: the same signed-in person cannot vote again.
    expect((await vote(domain, ballotFor(domain.contests), { userId: member, email: "x@school.edu" })).outcome).toBe(
      "already_voted",
    );

    const list = await buildEvent(a);
    await state.db.withTenant(a, async (tx) => {
      await tx.event.updateMany({ where: { id: list.eventId }, data: { access: "list" } });
      await tx.voter.create({
        data: { organizationId: a.organizationId, eventId: list.eventId, email: "listed@school.edu" },
      });
    });
    await open(a, list.eventId);
    expect((await vote(list, ballotFor(list.contests), { email: "other@school.edu" })).outcome).toBe("not_eligible");
    expect((await vote(list, ballotFor(list.contests), { email: "Listed@School.edu" })).outcome).toBe("ok");
    // A second account claiming the same listed address is still that one voter.
    expect((await vote(list, ballotFor(list.contests), { email: "listed@school.edu" })).outcome).toBe("already_voted");
  });

  it("lets each access code vote once, and only in its own event", async () => {
    const event = await buildEvent(a);
    const code = "ABCDEFGHJK";
    await state.db.withTenant(a, async (tx) => {
      await tx.event.updateMany({ where: { id: event.eventId }, data: { access: "code" } });
      await tx.voter.create({
        data: { organizationId: a.organizationId, eventId: event.eventId, codeHash: hashCode(event.eventId, code) },
      });
    });
    await open(a, event.eventId);
    expect(await getCodeStanding(a.organizationId, event.eventId, hashCode(event.eventId, code))).toBe("ok");
    expect((await vote(event, ballotFor(event.contests), { code: "ZZZZZZZZZZ" })).outcome).toBe("not_eligible");
    expect((await vote(event, ballotFor(event.contests), { code })).outcome).toBe("ok");
    expect((await vote(event, ballotFor(event.contests), { code })).outcome).toBe("already_voted");
    expect(await getCodeStanding(a.organizationId, event.eventId, hashCode(event.eventId, code))).toBe("used");
    expect(await getCodeStanding(b.organizationId, event.eventId, hashCode(event.eventId, code))).toBe("unknown");
  });
});

describe("journey counts", () => {
  it("counts an open event's page into its own organization only, and never a draft's", async () => {
    const draft = await buildEvent(a);
    await countFunnelStep(draft.eventId, "page");
    const live = await buildEvent(a);
    await open(a, live.eventId);
    await countFunnelStep(live.eventId, "page");
    await countFunnelStep(live.eventId, "ballot");
    const counts = (tenant: TestTenant) =>
      state.db.withTenant(
        tenant,
        (tx) =>
          tx.$queryRaw<{ event_id: string; step: string; count: number }[]>`
          SELECT event_id::text, step, count FROM funnel_counts ORDER BY step`,
      );
    expect(await counts(a)).toEqual([
      { event_id: live.eventId, step: "ballot", count: 1 },
      { event_id: live.eventId, step: "page", count: 1 },
    ]);
    expect(await counts(b)).toEqual([]);
  });
});

describe("voter profiles", () => {
  it("keeps a voter's name and Google photo, updating them on the next vote", async () => {
    const id = randomUUID();
    await rememberVoterProfile({ id, email: "Pat@School.edu", name: "Pat", avatarUrl: "https://example.com/p.png" });
    await rememberVoterProfile({ id, email: "pat@school.edu", name: "Pat Cruz", avatarUrl: "javascript:alert(1)" });
    const row = await state.db.withUser(id, (tx) => tx.user.findUnique({ where: { id } }));
    // The second photo was not a safe address, so the first is kept.
    expect(row).toMatchObject({
      email: "pat@school.edu",
      fullName: "Pat Cruz",
      avatarUrl: "https://example.com/p.png",
    });
  });
});

describe("schedule", () => {
  it("opens a due event, closes it on time and seals it", async () => {
    const event = await buildEvent(a);
    const soon = new Date(Date.now() + 1500);
    await setSchedule(a, event.eventId, { opensAt: soon, closesAt: new Date(Date.now() + 3000), reason: "" });
    expect((await getEvent(a, event.eventId))!.state).toBe("scheduled");
    await new Promise((r) => setTimeout(r, 1700));
    expect((await getEvent(a, event.eventId))!.state).toBe("open");
    await new Promise((r) => setTimeout(r, 1600));
    expect((await vote(event, ballotFor(event.contests))).outcome).toBe("not_open");
    const closed = (await getEvent(a, event.eventId))!;
    expect(closed.state).toBe("closed");
    expect(closed.sealedAt).not.toBeNull();
  });
});

describe("indexes", () => {
  it("finds the marks of one ballot by its own index, which sealing relies on", async () => {
    const indexes = await state.db.client.$queryRaw<{ indexdef: string }[]>`
      SELECT indexdef FROM pg_indexes WHERE indexname = 'ballot_selections_by_ballot'`;
    expect(indexes.map((row) => row.indexdef)).toEqual([
      expect.stringContaining("(organization_id, event_id, ballot_id)"),
    ]);
  });
});

describe("public database roles", () => {
  it("gives a role that is not the application nothing to read or run", async () => {
    const db = state.db.client;
    await db.$executeRawUnsafe("CREATE ROLE outsider NOLOGIN");
    const functions = await db.$queryRaw<{ name: string }[]>`
      SELECT p.proname AS name FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'public' AND has_function_privilege('outsider', p.oid, 'execute')`;
    expect(functions).toEqual([]);
    const tables = await db.$queryRaw<{ name: string }[]>`
      SELECT c.relname::text AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public' AND c.relkind = 'r'
         AND has_table_privilege('outsider', c.oid, 'SELECT, INSERT, UPDATE, DELETE')`;
    expect(tables).toEqual([]);
  });
});
