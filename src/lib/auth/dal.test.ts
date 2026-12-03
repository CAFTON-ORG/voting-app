import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { createTestTenant, startTestDatabase, type TestDatabase } from "../../../test/test-database";

const state = vi.hoisted(() => ({
  db: undefined as unknown as TestDatabase,
  authUser: null as null | { id: string; email: string; user_metadata?: Record<string, unknown> },
  cookie: undefined as string | undefined,
}));

vi.mock("@/server/tenant", () => ({
  withTenant: (...args: Parameters<TestDatabase["withTenant"]>) => state.db.withTenant(...args),
  withUser: (...args: Parameters<TestDatabase["withUser"]>) => state.db.withUser(...args),
  withNewOrganization: (...args: Parameters<TestDatabase["withNewOrganization"]>) =>
    state.db.withNewOrganization(...args),
}));
vi.mock("@/lib/supabase/server", () => ({
  isSupabaseConfigured: true,
  createClient: async () => ({
    auth: {
      getClaims: async () => ({
        data: state.authUser
          ? {
              claims: {
                sub: state.authUser.id,
                email: state.authUser.email,
                user_metadata: state.authUser.user_metadata,
                app_metadata: { provider: "google", providers: ["google"] },
              },
            }
          : null,
        error: null,
      }),
      mfa: {
        getAuthenticatorAssuranceLevel: async () => ({
          data: { currentLevel: "aal1", nextLevel: "aal1" },
          error: null,
        }),
      },
    },
  }),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (state.cookie ? { value: state.cookie } : undefined) }),
}));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn, // no per-request memo in tests
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));

import { ForbiddenError } from "@/lib/errors";

import { getCurrentUser, requireTenant, requireUser } from "./dal";

beforeAll(async () => {
  state.db = await startTestDatabase();
}, 60_000);
afterAll(() => state.db?.stop());
beforeEach(() => {
  state.authUser = null;
  state.cookie = undefined;
});

const signInAs = (id: string, email = `${id.slice(0, 8)}@example.com`) => {
  state.authUser = { id, email, user_metadata: { full_name: "Test Person" } };
};

describe("getCurrentUser / requireUser", () => {
  it("returns null and redirects to sign-in when there is no session", async () => {
    expect(await getCurrentUser()).toBeNull();
    await expect(requireUser()).rejects.toThrow("REDIRECT:/sign-in");
  });

  it("returns the verified user with a display name", async () => {
    const id = randomUUID();
    signInAs(id);
    expect(await getCurrentUser()).toMatchObject({ id, name: "Test Person" });
  });
});

describe("requireTenant", () => {
  it("sends a user with no organization to onboarding", async () => {
    signInAs(randomUUID());
    await expect(requireTenant()).rejects.toThrow("REDIRECT:/onboarding");
  });

  it("uses the only organization, with the user's role", async () => {
    const tenant = await createTestTenant(state.db, `solo-${randomUUID().slice(0, 6)}`);
    signInAs(tenant.userId);
    const access = await requireTenant();
    expect(access).toMatchObject({ organizationId: tenant.organizationId, role: "owner" });
  });

  it("asks a member of several organizations to choose, then honours a valid choice", async () => {
    const first = await createTestTenant(state.db, `multi-a-${randomUUID().slice(0, 6)}`);
    const secondId = randomUUID();
    await state.db.withNewOrganization(first.userId, secondId, async (tx) => {
      await tx.organization.create({ data: { id: secondId, slug: `multi-b-${secondId.slice(0, 6)}`, name: "B" } });
      await tx.membership.create({ data: { organizationId: secondId, userId: first.userId, role: "manager" } });
    });
    signInAs(first.userId);

    await expect(requireTenant()).rejects.toThrow("REDIRECT:/select-organization");
    state.cookie = secondId;
    expect(await requireTenant()).toMatchObject({ organizationId: secondId, role: "manager" });
  });

  it("ignores a remembered organization the user does not belong to", async () => {
    const mine = await createTestTenant(state.db, `mine-${randomUUID().slice(0, 6)}`);
    const other = await createTestTenant(state.db, `other-${randomUUID().slice(0, 6)}`);
    signInAs(mine.userId);
    state.cookie = other.organizationId;
    const access = await requireTenant();
    expect(access.organizationId).toBe(mine.organizationId);
  });

  it("enforces the permission for the user's role", async () => {
    const owner = await createTestTenant(state.db, `perm-${randomUUID().slice(0, 6)}`);
    const auditorId = randomUUID();
    await state.db.withUser(auditorId, (tx) =>
      tx.user.create({ data: { id: auditorId, email: `${auditorId.slice(0, 8)}@example.com` } }),
    );
    await state.db.withTenant(owner, (tx) =>
      tx.membership.create({ data: { organizationId: owner.organizationId, userId: auditorId, role: "auditor" } }),
    );
    signInAs(auditorId);

    expect(await requireTenant("events:read")).toMatchObject({ role: "auditor" });
    await expect(requireTenant("events:write")).rejects.toBeInstanceOf(ForbiddenError);
  });
});
