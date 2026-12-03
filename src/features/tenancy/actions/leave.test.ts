import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { state } from "../../../../test/mock-tenant";
import { createTestTenant, startTestDatabase } from "../../../../test/test-database";

vi.mock("@/server/tenant", async () => (await import("../../../../test/mock-tenant")).tenantMock);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));
const who = vi.hoisted(() => ({ access: null as unknown }));
vi.mock("@/lib/auth/dal", () => ({
  requireTenant: async () => who.access,
  ACTIVE_ORGANIZATION_COOKIE: "voting_org",
}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("next/headers", () => ({ cookies: async () => ({ delete: () => undefined }) }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));

import { listMyOrganizations } from "../repository/organizations";
import { closeOrganizationAction, leaveOrganizationAction } from "./leave";

beforeAll(async () => {
  state.db = await startTestDatabase();
}, 90_000);
afterAll(() => state.db?.stop());

describe("leaving and closing", () => {
  it("keeps one owner, lets others leave, and closes only when the name is typed", async () => {
    const club = await createTestTenant(state.db, `leave-${Date.now().toString(36)}`);
    const officer = randomUUID();
    await state.db.withUser(officer, (tx) =>
      tx.user.create({ data: { id: officer, email: `${officer.slice(0, 8)}@example.com` } }),
    );
    await state.db.withTenant(club, (tx) =>
      tx.membership.create({
        data: { organizationId: club.organizationId, userId: officer, role: "officer" },
      }),
    );
    const organization = { name: "Chess Club" };

    who.access = { ...club, role: "owner", organization };
    expect((await leaveOrganizationAction()).error).toMatch(/only owner/);

    who.access = { userId: officer, organizationId: club.organizationId, role: "officer", organization };
    await expect(leaveOrganizationAction()).rejects.toThrow("REDIRECT:/select-organization");
    expect(await listMyOrganizations(officer)).toEqual([]);

    who.access = { ...club, role: "owner", organization };
    expect((await closeOrganizationAction("chess")).error).toMatch(/exactly/);
    await expect(closeOrganizationAction(" Chess Club ")).rejects.toThrow("REDIRECT:/select-organization");
    expect(await listMyOrganizations(club.userId)).toEqual([]);
  });
});
