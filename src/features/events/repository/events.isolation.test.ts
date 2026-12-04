import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { randomUUID } from "node:crypto";

import { state, twoTenants } from "../../../../test/mock-tenant";
import { startTestDatabase, type TestTenant } from "../../../../test/test-database";

vi.mock("@/server/tenant", async () => (await import("../../../../test/mock-tenant")).tenantMock);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));

import {
  getBallotTimeline,
  listBallotActivity,
  advanceEvents,
  countOpenEvents,
  getDashboard,
  getEvent,
  listEventNames,
  listEventsPage,
  loadContests,
  lockEvent,
} from "./events";
import { buildEvent, open } from "../../../../test/voting-fixture";

let a: TestTenant;
let b: TestTenant;

beforeAll(async () => {
  state.db = await startTestDatabase();
  ({ a, b } = await twoTenants());
}, 90_000);
afterAll(() => state.db?.stop());
const params = { q: "", filters: {}, sort: "created", dir: "desc" as const, page: 1, pageSize: 10 };

describe("events repository", () => {
  it("shows each organization only its own events", async () => {
    const { eventId } = await buildEvent(a);
    await open(a, eventId);

    expect(await countOpenEvents(a)).toBe(1);
    expect(await countOpenEvents(b)).toBe(0);
    expect((await listEventsPage(a, params)).total).toBe(1);
    expect((await listEventsPage(b, params)).total).toBe(0);
    expect((await getDashboard(a)).stats.openEvents).toBe(1);
    expect((await getDashboard(b)).total).toBe(0);
    expect(await getEvent(a, eventId)).toMatchObject({ state: "open" });
    expect(await getEvent(b, eventId)).toBeNull();
    expect(await getEvent(a, randomUUID())).toBeNull();
    expect(await listEventNames(b)).toEqual([]);
    // Even asked with the other organization's id, row level security returns nothing.
    expect(await state.db.withTenant(b, (tx) => loadContests(tx, a.organizationId, eventId))).toEqual([]);
    expect(await state.db.withTenant(b, (tx) => lockEvent(tx, a.organizationId, eventId))).toBeNull();
    await state.db.withSystem((tx) => advanceEvents(tx));
    expect(await countOpenEvents(a)).toBe(1);
  });

  it("draws how ballots came in, per hour, for its own organization only", async () => {
    const { eventId } = await buildEvent(a);
    await state.db.withTenant(a, async (tx) => {
      for (const [key, at] of [
        ["user:t1", "2026-12-02T02:10:00Z"],
        ["user:t2", "2026-12-02T02:40:00Z"],
        ["user:t3", "2026-12-02T04:05:00Z"],
      ])
        await tx.participation.create({
          data: { organizationId: a.organizationId, eventId, voterKey: key, votedAt: new Date(at) },
        });
    });
    const timeline = await getBallotTimeline(a, eventId, "Asia/Manila");
    expect(timeline.unit).toBe("hour");
    // 10:00, 11:00 (none) and 12:00 in Manila: the quiet hour is kept, so the line shows the lull.
    expect(timeline.points).toEqual([
      { at: "2026-12-02T10:00", ballots: 2 },
      { at: "2026-12-02T11:00", ballots: 0 },
      { at: "2026-12-02T12:00", ballots: 1 },
    ]);
    expect(timeline.peak).toEqual({ at: "2026-12-02T10:00", ballots: 2 });
    expect(await getBallotTimeline(b, eventId, "Asia/Manila")).toEqual({ unit: "hour", points: [], peak: null });
  });

  it("lists ballots per day for its own organization's events, quiet days included", async () => {
    const { eventId } = await buildEvent(a);
    await state.db.withTenant(a, async (tx) => {
      for (const [key, at] of [
        ["user:d1", "2026-12-01T02:00:00Z"],
        ["user:d2", "2026-12-03T02:00:00Z"],
        ["user:d3", "2026-12-03T03:00:00Z"],
      ])
        await tx.participation.create({
          data: { organizationId: a.organizationId, eventId, voterKey: key, votedAt: new Date(at) },
        });
    });
    expect((await listBallotActivity(a, [eventId], "Asia/Manila"))[eventId]).toEqual([
      { day: "2026-12-01", ballots: 1 },
      { day: "2026-12-02", ballots: 0 },
      { day: "2026-12-03", ballots: 2 },
    ]);
    expect(await listBallotActivity(b, [eventId], "Asia/Manila")).toEqual({});
    expect(await listBallotActivity(a, [], "Asia/Manila")).toEqual({});
  });
});
