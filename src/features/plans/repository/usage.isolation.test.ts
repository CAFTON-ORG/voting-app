import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { state, twoTenants } from "../../../../test/mock-tenant";
import { startTestDatabase, type TestTenant } from "../../../../test/test-database";

vi.mock("@/server/tenant", async () => (await import("../../../../test/mock-tenant")).tenantMock);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));

import { buildEvent } from "../../../../test/voting-fixture";
import { countFor, getPlan, getPlanAndUsage } from "./usage";

let a: TestTenant;
let b: TestTenant;

beforeAll(async () => {
  state.db = await startTestDatabase();
  ({ a, b } = await twoTenants());
}, 90_000);
afterAll(() => state.db?.stop());

describe("plan usage", () => {
  it("counts only the organization's own things", async () => {
    await buildEvent(a);
    expect((await getPlanAndUsage(a)).usage).toEqual({ activeEvents: 1, members: 1, votersPerEvent: 0 });
    expect((await getPlanAndUsage(b)).usage.activeEvents).toBe(0);
    expect(await state.db.withTenant(b, (tx) => getPlan(tx, b))).toBe("pro");
    expect(await state.db.withTenant(b, (tx) => countFor(tx, a, "activeEvents"))).toBe(0);
  });
});
