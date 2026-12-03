import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { state, twoTenants } from "../../../../test/mock-tenant";
import { startTestDatabase, type TestTenant } from "../../../../test/test-database";

vi.mock("@/server/tenant", async () => (await import("../../../../test/mock-tenant")).tenantMock);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));

import { runCommand } from "@/features/events/services/events";
import { buildEvent, open } from "../../../../test/voting-fixture";
import { getElectionRecord, getPublishedResults, getResults, listGroupTurnout, listTurnout } from "./results";

let a: TestTenant;
let b: TestTenant;

beforeAll(async () => {
  state.db = await startTestDatabase();
  ({ a, b } = await twoTenants());
}, 90_000);
afterAll(() => state.db?.stop());

describe("results repository", () => {
  it("counts for the owning organization only", async () => {
    const { eventId } = await buildEvent(a);
    await open(a, eventId);
    await runCommand(a, eventId, "close");

    expect(await getResults(a, eventId)).toMatchObject({ ballots: 0 });
    expect(await getResults(b, eventId)).toBeNull();
    // Private results are never published, whoever asks.
    expect(await getPublishedResults(a.organizationId, eventId)).toBeNull();
    expect(await getPublishedResults(b.organizationId, eventId)).toBeNull();
    expect(await listTurnout(a)).toHaveLength(1);
    expect(await listTurnout(b)).toEqual([]);
    expect(await listGroupTurnout(b, eventId)).toEqual([]);
    expect((await getElectionRecord(a, eventId)).history.map((h) => h.action)).toContain("event.closed");
    expect(await getElectionRecord(b, eventId)).toEqual({ listed: 0, voted: 0, history: [] });
  });
});
