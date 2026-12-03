import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { state, twoTenants } from "../../../../test/mock-tenant";
import { startTestDatabase, type TestTenant } from "../../../../test/test-database";

vi.mock("@/server/tenant", async () => (await import("../../../../test/mock-tenant")).tenantMock);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));

import {
  getOrganization,
  getPlatformStats,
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
});
