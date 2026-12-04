import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { state, twoTenants } from "../../../../test/mock-tenant";
import { startTestDatabase, type TestTenant } from "../../../../test/test-database";

vi.mock("@/server/tenant", async () => (await import("../../../../test/mock-tenant")).tenantMock);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));

import { countFunnelStep } from "@/features/public-voting/repository/public";

import { buildEvent, open } from "../../../../test/voting-fixture";
import {
  getActiveOrganizations,
  getDailyGrowth,
  getOrganization,
  getOrganizerFunnel,
  getPlatformStats,
  getSignupFunnel,
  getVoterFunnel,
  listAttention,
  listAuditPage,
  listOrganizationActivity,
  listOrganizationMembers,
  listOrganizationsPage,
  listPlatformAudit,
  listUsersPage,
  setOrganizationPlan,
  setOrganizationSuspended,
} from "./admin";

let a: TestTenant;
let b: TestTenant;

beforeAll(async () => {
  state.db = await startTestDatabase();
  ({ a, b } = await twoTenants());
}, 90_000);
afterAll(() => state.db?.stop());
const params = { q: "", filters: {}, sort: "created", dir: "desc" as const, page: 1, pageSize: 10 };

describe("platform admin repository", () => {
  it("reads across organizations through its functions and records what it changes", async () => {
    expect((await getPlatformStats()).organizations).toBe(2);
    expect((await listOrganizationsPage(params)).total).toBe(2);
    expect(await getOrganization(a.organizationId)).toMatchObject({ slug: a.slug });
    expect(await listOrganizationMembers(a.organizationId)).toHaveLength(1);
    expect(await listOrganizationActivity(a.organizationId)).toEqual([]);
    expect((await listUsersPage(params)).total).toBe(2);
    expect(await setOrganizationPlan(a.organizationId, "starter", "admin@example.com")).toBe(true);
    expect(await setOrganizationSuspended(b.organizationId, true, "Testing", "admin@example.com")).toBe(true);
    expect((await listAttention()).suspended.map((o) => o.id)).toEqual([b.organizationId]);
    expect(await listPlatformAudit()).toHaveLength(2);
    expect((await listAuditPage(params)).total).toBe(2);
    // The application role itself still sees one organization at a time.
    expect(await state.db.withTenant(a, (tx) => tx.organization.count())).toBe(1);
  });

  it("counts journeys from events and daily totals, never people", async () => {
    const { eventId } = await buildEvent(a);
    // A draft's page is not counted: nobody can vote in it.
    await countFunnelStep(eventId, "page");
    await open(a, eventId);
    await countFunnelStep(eventId, "page");
    await countFunnelStep(eventId, "page");
    await countFunnelStep(eventId, "ballot");
    await state.db.withTenant(a, (tx) =>
      tx.participation.create({
        data: { organizationId: a.organizationId, eventId, voterKey: "user:x", email: "x@school.edu" },
      }),
    );

    const voters = await getVoterFunnel(null);
    expect(voters.total).toMatchObject({ pageViews: 2, ballotViews: 1, ballots: 1 });
    expect(voters.events[0]).toMatchObject({ eventId, pageViews: 2, ballotViews: 1, ballots: 1 });
    expect(Object.fromEntries((await getOrganizerFunnel(null)).map((s) => [s.step, s.organizations]))).toEqual({
      created: 2,
      built: 1,
      opened: 1,
      voted: 1,
      finalized: 0,
      paid: 0,
    });
    expect(await getSignupFunnel(null)).toEqual({ signedUp: 2, joined: 2 });
    const growth = await getDailyGrowth(3);
    expect(growth).toHaveLength(3);
    expect(growth.at(-1)).toMatchObject({ ballots: 1 });
    // One organization received a ballot this period, none in the one before.
    expect(await getActiveOrganizations(30)).toEqual({ current: 1, previous: 0 });

    // The counts are the organization's own: another one sees none of them.
    const seen = (tenant: TestTenant) =>
      state.db.withTenant(tenant, (tx) => tx.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM funnel_counts`);
    expect((await seen(a))[0].n).toBe(2);
    expect((await seen(b))[0].n).toBe(0);
  });
});
