import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { advanceEvents } from "@/features/events/repository/events";
import { PLAN_IDS, PLANS } from "@/features/plans/rules/plans";
import { getResults } from "@/features/results/repository/results";
import { runCommand } from "@/features/events/services/events";
import { hashCode, newReceipt } from "@/features/voters/services/codes";

import { state, twoTenants } from "../../../../test/mock-tenant";
import { startTestDatabase, type TestTenant } from "../../../../test/test-database";
import { ballotFor, buildEvent, open } from "../../../../test/voting-fixture";

vi.mock("@/server/tenant", async () => (await import("../../../../test/mock-tenant")).tenantMock);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));

import { getPublicEvent, writeBallot } from "./public";

let a: TestTenant;
let b: TestTenant;

beforeAll(async () => {
  state.db = await startTestDatabase();
  ({ a, b } = await twoTenants());
}, 90_000);
afterAll(() => state.db?.stop());

describe("rules added to the database", () => {
  it("keeps the database's plan limits in step with the app's", async () => {
    for (const plan of PLAN_IDS) {
      const rows = await state.db.withSystem(
        (tx) => tx.$queryRaw<{ n: number | null }[]>`SELECT plan_voter_limit(${plan}) AS n`,
      );
      expect(rows[0].n, plan).toBe(PLANS[plan].limits.votersPerEvent);
    }
  });

  it("refuses a ballot past the plan's limit where there is no voter list", async () => {
    const event = await buildEvent(a);
    await open(a, event.eventId);
    await state.db.client.$executeRaw`UPDATE organizations SET plan = 'free' WHERE id = ${a.organizationId}::uuid`;
    const limit = PLANS.free.limits.votersPerEvent!;
    await state.db.client.$executeRaw`
      INSERT INTO participations (organization_id, event_id, voter_key)
      SELECT ${a.organizationId}::uuid, ${event.eventId}::uuid, 'user:filler-' || n FROM generate_series(1, ${limit - 1}::int) n`;
    const cast = (userId: string) =>
      writeBallot({
        organizationId: a.organizationId,
        eventId: event.eventId,
        userId,
        email: "someone@school.edu",
        codeHash: null,
        receiptHash: hashCode(event.eventId, newReceipt()),
        selections: ballotFor(event.contests),
      });
    const last = randomUUID();
    expect(await cast(last)).toBe("ok");
    expect(await cast(randomUUID())).toBe("full");
    // Someone who has voted still hears that, not that the vote is full.
    expect(await cast(last)).toBe("already_voted");
    expect(await getPublicEvent(event.slug)).toMatchObject({ full: true });
    await state.db.client.$executeRaw`UPDATE organizations SET plan = 'pro' WHERE id = ${a.organizationId}::uuid`;
  });

  it("advances only the organization in context, and everyone's for the scheduled job", async () => {
    const mine = await buildEvent(a);
    const theirs = await buildEvent(b);
    await open(a, mine.eventId);
    await open(b, theirs.eventId);
    await state.db.client.$executeRaw`
      UPDATE events SET opens_at = now() - interval '2 hours', closes_at = now() - interval '1 hour'
       WHERE id IN (${mine.eventId}::uuid, ${theirs.eventId}::uuid)`;
    const stateOf = async (tenant: TestTenant, id: string) =>
      (await state.db.withTenant(tenant, (tx) => tx.event.findFirstOrThrow({ where: { id } }))).state;

    await state.db.withTenant(a, (tx) => advanceEvents(tx));
    expect(await stateOf(a, mine.eventId)).toBe("closed");
    expect(await stateOf(b, theirs.eventId)).toBe("open");
    await state.db.withSystem((tx) => advanceEvents(tx));
    expect(await stateOf(b, theirs.eventId)).toBe("closed");
  });

  it("locks the quorum once open, keeps thresholds to motions and applies both to the count", async () => {
    const event = await buildEvent(b);
    const [single, , motion] = event.contests;
    await state.db.withTenant(b, async (tx) => {
      await tx.event.updateMany({ where: { id: event.eventId }, data: { quorum: 2 } });
      await tx.contest.updateMany({ where: { id: motion.id }, data: { passRule: "two_thirds" } });
    });
    await expect(
      state.db.withTenant(b, (tx) =>
        tx.contest.updateMany({ where: { id: single.id }, data: { passRule: "majority" } }),
      ),
    ).rejects.toThrow(/contests_pass_rule_motion/);
    await open(b, event.eventId);
    await expect(
      state.db.withTenant(b, (tx) => tx.event.updateMany({ where: { id: event.eventId }, data: { quorum: 1 } })),
    ).rejects.toThrow(/locked/);
    const selections = ballotFor(await event.read(), 0);
    expect(
      await writeBallot({
        organizationId: b.organizationId,
        eventId: event.eventId,
        userId: randomUUID(),
        email: "v@school.edu",
        codeHash: null,
        receiptHash: hashCode(event.eventId, newReceipt()),
        selections,
      }),
    ).toBe("ok");
    await runCommand(b, event.eventId, "close");
    const results = (await getResults(b, event.eventId))!;
    expect(results.quorum).toEqual({ needed: 2, cast: 1, met: false });
    expect(results.contests.find((c) => c.id === motion.id)!.motion).toMatchObject({
      outcome: "no_quorum",
      yes: 1,
      no: 0,
      forName: "Yes",
    });
  });
});
