import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { state, twoTenants } from "../../../../test/mock-tenant";
import { startTestDatabase, type TestTenant } from "../../../../test/test-database";

vi.mock("@/server/tenant", async () => (await import("../../../../test/mock-tenant")).tenantMock);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));

import { buildEvent } from "../../../../test/voting-fixture";
import { getVoterInsights, listTurnoutForExport, listTurnoutPage, listVotersPage, setCodes } from "./voters";

let a: TestTenant;
let b: TestTenant;

beforeAll(async () => {
  state.db = await startTestDatabase();
  ({ a, b } = await twoTenants());
}, 90_000);
afterAll(() => state.db?.stop());
const params = { q: "", filters: {}, sort: "created", dir: "desc" as const, page: 1, pageSize: 10 };

describe("voters repository", () => {
  it("lists voters to their own organization only", async () => {
    const { eventId } = await buildEvent(a);
    await state.db.withTenant(a, (tx) =>
      tx.voter.create({ data: { organizationId: a.organizationId, eventId, email: "v@school.edu", name: "Vee" } }),
    );
    expect((await listVotersPage(a, params)).items).toMatchObject([{ name: "Vee", voted: false }]);
    expect((await listVotersPage(b, params)).total).toBe(0);
    expect((await listVotersPage(b, params, eventId)).total).toBe(0);
  });

  it("lists who voted without a voter list, by address only, to its own organization", async () => {
    const { eventId } = await buildEvent(a);
    await state.db.withTenant(a, async (tx) => {
      await tx.participation.create({
        data: { organizationId: a.organizationId, eventId, voterKey: "user:one", email: "one@school.edu" },
      });
      // Voted with a code: no address, so not listed.
      await tx.participation.create({ data: { organizationId: a.organizationId, eventId, voterKey: "code:x" } });
    });
    const mine = await listTurnoutPage(a, { ...params, sort: "email", dir: "asc" }, eventId);
    expect(mine.items).toEqual([
      {
        id: expect.any(String),
        eventId,
        eventName: expect.any(String),
        email: "one@school.edu",
        name: null,
        avatarUrl: null,
      },
    ]);
    expect((await listTurnoutPage(b, params)).total).toBe(0);
    expect((await listTurnoutPage(b, params, eventId)).total).toBe(0);
  });

  it("names a voter, with their photo, to the organization they voted in only", async () => {
    const { eventId } = await buildEvent(a);
    const voter = randomUUID();
    await state.db.withUser(voter, (tx) =>
      tx.user.create({
        data: { id: voter, email: "named@school.edu", fullName: "Ana Reyes", avatarUrl: "https://example.com/a.png" },
      }),
    );
    await state.db.withTenant(a, (tx) =>
      tx.participation.create({
        data: {
          organizationId: a.organizationId,
          eventId,
          voterKey: `user:${voter}`,
          userId: voter,
          email: "named@school.edu",
        },
      }),
    );
    const named = (await listTurnoutPage(a, params, eventId)).items[0];
    expect(named).toMatchObject({ name: "Ana Reyes", avatarUrl: "https://example.com/a.png" });
    // Another organization gets no profile for someone who never voted with it.
    const other = await state.db.withTenant(
      b,
      (tx) => tx.$queryRaw<unknown[]>`SELECT * FROM voter_profiles(${[voter]}::uuid[])`,
    );
    expect(other).toEqual([]);
    // The spreadsheet names them too, for this event and across events, and never to another organization.
    expect(await listTurnoutForExport(a, eventId)).toEqual([
      { name: "Ana Reyes", email: "named@school.edu", eventName: expect.any(String) },
    ]);
    expect((await listTurnoutForExport(a)).map((r) => r.email)).toContain("named@school.edu");
    expect(await listTurnoutForExport(b)).toEqual([]);
  });

  it("sums turnout by domain, event and hour, for its own organization only", async () => {
    const { eventId } = await buildEvent(a, "Insights vote");
    await state.db.withTenant(a, async (tx) => {
      for (const [key, email, at] of [
        ["user:i1", "i1@campus.edu", "2026-12-02T02:10:00Z"],
        ["user:i2", "i2@campus.edu", "2026-12-02T02:50:00Z"],
        ["user:i3", "i3@mail.com", "2026-12-02T05:00:00Z"],
      ])
        await tx.participation.create({
          data: { organizationId: a.organizationId, eventId, voterKey: key, email, votedAt: new Date(at) },
        });
    });
    const insights = await getVoterInsights(a, "Asia/Manila");
    expect(insights.byDomain).toEqual(
      expect.arrayContaining([
        { domain: "campus.edu", voters: 2 },
        { domain: "mail.com", voters: 1 },
      ]),
    );
    expect(insights.byEvent).toContainEqual({ name: "Insights vote", ballots: 3 });
    // 10:10 and 10:50, then 13:00, in Manila.
    expect(insights.byHour[10].ballots).toBeGreaterThanOrEqual(2);
    expect(insights.byHour[13].ballots).toBeGreaterThanOrEqual(1);
    expect(insights.byHour).toHaveLength(24);
    const other = await getVoterInsights(b, "Asia/Manila");
    expect(other).toMatchObject({ people: 0, ballots: 0, byDomain: [], byEvent: [] });
  });

  it("gives new codes to its own organization's voters only", async () => {
    const { eventId } = await buildEvent(a);
    const voter = await state.db.withTenant(a, (tx) =>
      tx.voter.create({ data: { organizationId: a.organizationId, eventId, codeHash: "1".repeat(64) } }),
    );
    const next = { id: voter.id, codeHash: "2".repeat(64), codeHint: "XYZ" };
    const stored = () => state.db.withTenant(a, (tx) => tx.voter.findFirstOrThrow({ where: { id: voter.id } }));

    // Another organization naming this voter changes nothing.
    await state.db.withTenant(b, (tx) => setCodes(tx, a.organizationId, [next]));
    expect((await stored()).codeHash).toBe("1".repeat(64));
    await state.db.withTenant(a, (tx) => setCodes(tx, a.organizationId, [next]));
    expect(await stored()).toMatchObject({ codeHash: next.codeHash, codeHint: "XYZ" });
  });
});
