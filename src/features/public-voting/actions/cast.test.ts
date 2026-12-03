import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { state, twoTenants } from "../../../../test/mock-tenant";
import { startTestDatabase, type TestTenant } from "../../../../test/test-database";

vi.mock("@/server/tenant", async () => (await import("../../../../test/mock-tenant")).tenantMock);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));
const who = vi.hoisted(() => ({ user: null as null | { id: string; email: string } }));
vi.mock("@/lib/auth/dal", () => ({ getCurrentUser: async () => who.user }));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
// Work after the response (saving the voter's name) runs at once here.
vi.mock("next/server", () => ({ after: (task: () => Promise<unknown>) => void task() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": "203.0.113.7" }) }));

import { ballotFor, buildEvent, open } from "../../../../test/voting-fixture";
import { castBallotAction, checkCodeAction, checkReceiptAction } from "./cast";

let a: TestTenant;
let b: TestTenant;

beforeAll(async () => {
  state.db = await startTestDatabase();
  ({ a, b } = await twoTenants());
}, 90_000);
afterAll(() => state.db?.stop());

describe("cast actions", () => {
  it("needs a signed-in voter, records one ballot and lets the receipt be checked", async () => {
    const event = await buildEvent(a);
    await open(a, event.eventId);
    const input = { selections: ballotFor(event.contests) };

    expect(await castBallotAction(event.slug, input)).toMatchObject({ ok: false, error: "Sign in to vote." });
    who.user = { id: "11111111-1111-4111-8111-111111111111", email: "v@school.edu" };
    const cast = await castBallotAction(event.slug, input);
    expect(cast.ok).toBe(true);
    expect(await castBallotAction(event.slug, input)).toMatchObject({ ok: false });
    if (cast.ok) expect(await checkReceiptAction(event.slug, cast.receipt)).toEqual({ found: true });
    expect((await checkCodeAction(event.slug, "ABCDEFGHJK")).ok).toBe(false);
    expect(b).toBeDefined();
  });
});
