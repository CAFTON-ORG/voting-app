import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { state, twoTenants } from "../../../../test/mock-tenant";
import { startTestDatabase, type TestTenant } from "../../../../test/test-database";

vi.mock("@/server/tenant", async () => (await import("../../../../test/mock-tenant")).tenantMock);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));
const admin = vi.hoisted(() => ({ allowed: true }));
vi.mock("@/lib/auth/platform-admin", () => ({
  requirePlatformAdmin: async () => {
    if (!admin.allowed) throw new Error("NOT_ADMIN");
    return { email: "admin@example.com" };
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));

import { setPlanAction, suspendOrganizationAction } from "./admin";

let a: TestTenant;
let b: TestTenant;

beforeAll(async () => {
  state.db = await startTestDatabase();
  ({ a, b } = await twoTenants());
}, 90_000);
afterAll(() => state.db?.stop());

describe("platform admin actions", () => {
  it("is closed to everyone else, and needs a reason to suspend", async () => {
    admin.allowed = false;
    await expect(setPlanAction(a.organizationId, "pro")).rejects.toThrow("NOT_ADMIN");
    admin.allowed = true;
    expect(await setPlanAction(a.organizationId, "starter")).toEqual({ saved: true });
    expect((await suspendOrganizationAction(b.organizationId, " ")).error).toBeTruthy();
    expect(await suspendOrganizationAction(b.organizationId, "Abuse report")).toEqual({ saved: true });
  });
});
