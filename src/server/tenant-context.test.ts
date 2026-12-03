import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createTestTenant, startTestDatabase, type TestDatabase, type TestTenant } from "../../test/test-database";
import { NotAMemberError } from "./tenant-context";

let testDb: TestDatabase;
let a: TestTenant;
let b: TestTenant;

beforeAll(async () => {
  testDb = await startTestDatabase();
  a = await createTestTenant(testDb, "court-a");
  b = await createTestTenant(testDb, "court-b");
}, 60_000);

afterAll(() => testDb?.stop());

describe("tenant context", () => {
  it("shows a member only their own organization's data", async () => {
    const orgs = await testDb.withTenant(a, (tx) => tx.organization.findMany());
    expect(orgs.map((o) => o.slug)).toEqual(["court-a"]);

    const members = await testDb.withTenant(a, (tx) => tx.membership.findMany());
    expect(members.every((m) => m.organizationId === a.organizationId)).toBe(true);
  });

  it("refuses a user who is not a member of the organization", async () => {
    await expect(
      testDb.withTenant({ userId: b.userId, organizationId: a.organizationId }, (tx) => tx.organization.findMany()),
    ).rejects.toBeInstanceOf(NotAMemberError);
  });

  it("returns nothing, not everything, even if the code forgets to filter", async () => {
    await testDb.withTenant(a, (tx) =>
      tx.auditEvent.create({
        data: {
          organizationId: a.organizationId,
          actorUserId: a.userId,
          action: "test",
          entity: "organization",
        },
      }),
    );
    const seenByB = await testDb.withTenant(b, (tx) => tx.auditEvent.findMany());
    expect(seenByB).toEqual([]);
  });

  it("blocks writing a row into another organization", async () => {
    await expect(
      testDb.withTenant(b, (tx) =>
        tx.membership.create({
          data: { organizationId: a.organizationId, userId: b.userId, role: "owner" },
        }),
      ),
    ).rejects.toThrow();
  });

  it("lists a user's own organizations without an active one", async () => {
    const mine = await testDb.withUser(a.userId, (tx) => tx.organization.findMany());
    expect(mine.map((o) => o.slug)).toEqual(["court-a"]);
  });

  it("keeps the audit log append-only", async () => {
    await expect(
      testDb.withTenant(a, (tx) => tx.auditEvent.updateMany({ data: { action: "tampered" } })),
    ).rejects.toThrow();
    await expect(testDb.withTenant(a, (tx) => tx.auditEvent.deleteMany())).rejects.toThrow();
  });

  it("rejects an id that is not a uuid before touching the database", async () => {
    await expect(
      testDb.withTenant({ userId: "x' OR '1'='1", organizationId: randomUUID() }, (tx) => tx.organization.findMany()),
    ).rejects.toThrow();
  });
});
