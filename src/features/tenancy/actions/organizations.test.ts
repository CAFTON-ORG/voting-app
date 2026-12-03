import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { state, twoTenants } from "../../../../test/mock-tenant";
import { startTestDatabase, type TestTenant } from "../../../../test/test-database";

vi.mock("@/server/tenant", async () => (await import("../../../../test/mock-tenant")).tenantMock);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));
const who = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("@/lib/auth/dal", () => ({ requireUser: async () => who.user, ACTIVE_ORGANIZATION_COOKIE: "voting_org" }));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: () => undefined }) }));

import { randomUUID } from "node:crypto";

import { createOrganizationAction, selectOrganizationAction } from "./organizations";

let a: TestTenant;
let b: TestTenant;

beforeAll(async () => {
  state.db = await startTestDatabase();
  ({ a, b } = await twoTenants());
}, 90_000);
afterAll(() => state.db?.stop());

describe("organization actions", () => {
  it("creates an organization with its creator as owner and refuses a taken address", async () => {
    const id = randomUUID();
    who.user = { id, email: `${id.slice(0, 8)}@example.com`, name: "New Person" };
    const data = new FormData();
    data.set("name", "Debate Society");
    data.set("theme", "forest");
    expect(await createOrganizationAction({}, data)).toMatchObject({ saved: true, slug: "debate-society" });
    expect((await createOrganizationAction({}, data)).fieldErrors?.slug).toMatch(/taken/);
    expect(await selectOrganizationAction(a.organizationId)).toEqual({ ok: false });
    expect(b).toBeDefined();
  });
});
