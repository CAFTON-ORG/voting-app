import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { state, twoTenants } from "../../../../test/mock-tenant";
import { startTestDatabase, type TestTenant } from "../../../../test/test-database";
import { buildEvent } from "../../../../test/voting-fixture";

vi.mock("@/server/tenant", async () => (await import("../../../../test/mock-tenant")).tenantMock);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));

import {
  getNomination,
  getNominationEvent,
  listNominations,
  listOwnNominations,
  setNominationStatus,
  writeNomination,
} from "./nominations";

let a: TestTenant;
let b: TestTenant;

beforeAll(async () => {
  state.db = await startTestDatabase();
  ({ a, b } = await twoTenants());
}, 90_000);
afterAll(() => state.db?.stop());

describe("nominations repository", () => {
  it("keeps each organization's nominations to itself", async () => {
    const { eventId, slug, contests } = await buildEvent(a);
    // Switched off, a draft is nobody's business.
    expect(await getNominationEvent(slug)).toBeNull();
    await state.db.withTenant(a, (tx) =>
      tx.event.updateMany({ where: { id: eventId }, data: { nominationsOpen: true } }),
    );
    expect(await getNominationEvent(slug)).toMatchObject({ id: eventId, organizationId: a.organizationId });

    const userId = randomUUID();
    const input = {
      organizationId: a.organizationId,
      eventId,
      contestId: contests[0].id,
      userId,
      email: "n@school.edu",
      name: "Nominee",
      subtitle: "",
      statement: "",
    };
    // Another organization's context cannot file into this event.
    expect(await writeNomination({ ...input, organizationId: b.organizationId })).toBe("not_found");
    expect(await writeNomination(input)).toBe("ok");
    expect(await listOwnNominations(a.organizationId, eventId, userId)).toHaveLength(1);
    expect(await listOwnNominations(b.organizationId, eventId, userId)).toEqual([]);

    const [row] = await listNominations(a, eventId);
    expect(await listNominations(b, eventId)).toEqual([]);
    expect(await state.db.withTenant(b, (tx) => getNomination(tx, a.organizationId, eventId, row.id))).toBeNull();
    await state.db.withTenant(b, (tx) => setNominationStatus(tx, b, row.id, "declined", null));
    expect((await listNominations(a, eventId))[0].status).toBe("pending");
    await state.db.withTenant(a, (tx) => setNominationStatus(tx, a, row.id, "declined", null));
    expect((await listNominations(a, eventId))[0].status).toBe("declined");
  });
});
