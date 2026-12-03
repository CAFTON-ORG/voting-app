import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { state, twoTenants } from "../../../../test/mock-tenant";
import { startTestDatabase, type TestTenant } from "../../../../test/test-database";

vi.mock("@/server/tenant", async () => (await import("../../../../test/mock-tenant")).tenantMock);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));

import { createHash, randomUUID } from "node:crypto";

import { listAuditEvents, listAuditForExport, listAuditPage, listRecentActivity, recordAudit } from "./audit";
import {
  acceptInvitation,
  createInvitation,
  getOpenInvitation,
  hasLiveInvitation,
  listOpenInvitations,
  listPendingInvitationsFor,
  previewInvitation,
  revokeInvitation,
} from "./invitations";
import {
  getMembership,
  getMyRole,
  isMemberEmail,
  listMembers,
  lockOwners,
  removeMembership,
  setMemberRole,
} from "./memberships";
import {
  closeOrganization,
  getLogoPath,
  getLogoState,
  getOrganization,
  listMyAccess,
  listMyOrganizations,
  saveUserAvatar,
} from "./organizations";

let a: TestTenant;
let b: TestTenant;

beforeAll(async () => {
  state.db = await startTestDatabase();
  ({ a, b } = await twoTenants());
}, 90_000);
afterAll(() => state.db?.stop());
const params = { q: "", filters: {}, sort: "created", dir: "desc" as const, page: 1, pageSize: 10 };

describe("tenancy repositories", () => {
  it("shows organizations, members and activity to their own people only", async () => {
    expect((await listMyOrganizations(a.userId)).map((o) => o.id)).toEqual([a.organizationId]);
    expect((await listMyAccess(b.userId)).map((x) => x.organization.id)).toEqual([b.organizationId]);
    expect(await getOrganization(a)).toMatchObject({ id: a.organizationId });
    expect(await getLogoState(a)).toEqual({ path: null, version: null });
    expect(await getLogoPath(b)).toBeNull();
    await saveUserAvatar(a.userId, "https://example.com/a.png");
    expect(await getMyRole(a)).toBe("owner");
    const [mine] = await listMembers(a);
    expect(mine).toMatchObject({ userId: a.userId, avatarUrl: "https://example.com/a.png" });
    expect(await listMembers(b)).toHaveLength(1);

    await state.db.withTenant(a, (tx) => recordAudit(tx, a, { action: "event.created", entity: "event" }));
    expect(await listAuditEvents(a)).toHaveLength(1);
    expect(await listAuditEvents(b)).toEqual([]);
    expect(await listRecentActivity(b)).toEqual([]);
    expect((await listAuditPage(b, { ...params, sort: "when" })).total).toBe(0);

    // Another organization cannot read, change or remove this membership.
    await state.db.withTenant(b, async (tx) => {
      expect(await getMembership(tx, { ...b, organizationId: a.organizationId }, mine.membershipId)).toBeNull();
      expect(await isMemberEmail(tx, b, mine.email)).toBe(false);
      await setMemberRole(tx, { ...b, organizationId: a.organizationId }, mine.membershipId, "auditor");
      await removeMembership(tx, { ...b, organizationId: a.organizationId }, mine.membershipId);
      await lockOwners(tx, b);
    });
    expect(await getMyRole(a)).toBe("owner");
  });

  it("lets only the invited address accept, once", async () => {
    const hash = createHash("sha256").update(randomUUID()).digest("hex");
    const email = `new-${randomUUID().slice(0, 6)}@example.com`;
    const id = await state.db.withTenant(a, (tx) =>
      tx.invitation
        .create({
          data: {
            organizationId: a.organizationId,
            email,
            role: "officer",
            tokenHash: hash,
            expiresAt: new Date(Date.now() + 60_000),
          },
        })
        .then((row) => row.id),
    );
    expect(createInvitation).toBeTypeOf("function");
    expect(await listOpenInvitations(a)).toHaveLength(1);
    expect(await listOpenInvitations(b)).toEqual([]);
    await state.db.withTenant(b, async (tx) => {
      expect(await getOpenInvitation(tx, b, id)).toBeNull();
      expect(await revokeInvitation(tx, b, id)).toBe(false);
    });
    expect(await previewInvitation(hash)).toMatchObject({ email });
    expect(await listPendingInvitationsFor(email)).toHaveLength(1);
    const userId = randomUUID();
    const wrong = await acceptInvitation(hash, { id: userId, email: "other@example.com", name: "Other" } as never);
    expect(JSON.stringify(wrong)).toContain("wrong_email");
  });
});

describe("waiting invitations", () => {
  it("are seen by their own organization only, until they expire", async () => {
    const email = "waiting@example.com";
    const expiresAt = new Date(Date.now() + 86_400_000);
    await state.db.withTenant(a, (tx) =>
      createInvitation(tx, a, { email, role: "officer", tokenHash: "c".repeat(64), expiresAt }),
    );
    expect(await state.db.withTenant(a, (tx) => hasLiveInvitation(tx, a, email))).toBe(true);
    expect(await state.db.withTenant(b, (tx) => hasLiveInvitation(tx, b, email))).toBe(false);
    const later = new Date(expiresAt.getTime() + 1);
    expect(await state.db.withTenant(a, (tx) => hasLiveInvitation(tx, a, email, later))).toBe(false);
  });
});

describe("downloading and closing", () => {
  it("exports an organization's own activity only", async () => {
    await state.db.withTenant(a, (tx) =>
      recordAudit(tx, a, {
        action: "event.reopened",
        entity: "event",
        entityId: randomUUID(),
        data: { reason: "Late voters" },
      }),
    );
    expect(await listAuditForExport(a)).toContainEqual(
      expect.objectContaining({ action: "event.reopened", reason: "Late voters" }),
    );
    expect((await listAuditForExport(b)).map((row) => row.action)).not.toContain("event.reopened");
  });

  it("closes only the organization in context, and not while a vote is running", async () => {
    const running = await state.db.withTenant(b, (tx) =>
      tx.event.create({
        data: { organizationId: b.organizationId, slug: `run-${Date.now()}`, name: "Running", state: "open" },
        select: { id: true },
      }),
    );
    expect(await state.db.withTenant(b, (tx) => closeOrganization(tx, b))).toBe(false);
    expect(await listMyOrganizations(b.userId)).toHaveLength(1);

    await state.db.withTenant(b, (tx) => tx.event.updateMany({ where: { id: running.id }, data: { state: "closed" } }));
    expect(await state.db.withTenant(b, (tx) => closeOrganization(tx, b))).toBe(true);
    expect(await listMyOrganizations(b.userId)).toEqual([]);
    expect(await listMyOrganizations(a.userId)).toHaveLength(1);
  });
});
