import { randomUUID } from "node:crypto";

import { createTestTenant, type TestDatabase, type TestTenant } from "./test-database";

/** The in-memory database the mocked `@/server/tenant` talks to. Set it in `beforeAll`. */
export const state = { db: undefined as unknown as TestDatabase };

type Name = Exclude<keyof TestDatabase, "client" | "stop">;

const forward = <K extends Name>(name: K) =>
  ((...args: unknown[]) => (state.db[name] as (...a: unknown[]) => unknown)(...args)) as TestDatabase[K];

/** Use as: vi.mock("@/server/tenant", async () => (await import(".../test/mock-tenant")).tenantMock) */
export const tenantMock = {
  withTenant: forward("withTenant"),
  withUser: forward("withUser"),
  withNewOrganization: forward("withNewOrganization"),
  withPublicSlug: forward("withPublicSlug"),
  withPublic: forward("withPublic"),
  withActor: forward("withActor"),
  withSystem: forward("withSystem"),
};

const short = () => randomUUID().slice(0, 6);

/** Two unrelated organizations, so every check can ask whether one sees the other's rows. */
export async function twoTenants(): Promise<{ a: TestTenant; b: TestTenant }> {
  return {
    a: await createTestTenant(state.db, `org-a-${short()}`),
    b: await createTestTenant(state.db, `org-b-${short()}`),
  };
}
