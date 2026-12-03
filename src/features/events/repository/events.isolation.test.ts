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
});
