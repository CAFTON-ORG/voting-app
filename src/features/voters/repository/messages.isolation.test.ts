import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { runCommand } from "@/features/events/services/events";

import { state, twoTenants } from "../../../../test/mock-tenant";
import { startTestDatabase, type TestTenant } from "../../../../test/test-database";
import { buildEvent, open } from "../../../../test/voting-fixture";

vi.mock("@/server/tenant", async () => (await import("../../../../test/mock-tenant")).tenantMock);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));

import { claimMessages, finishMessage, getMessageSummary, queueMessages } from "./messages";
import { eraseVoterDetails, listVotersForExport } from "./voters";

let a: TestTenant;
let b: TestTenant;

beforeAll(async () => {
  state.db = await startTestDatabase();
  ({ a, b } = await twoTenants());
}, 90_000);
afterAll(() => state.db?.stop());

/** An open event whose voter list holds the given addresses. */
async function listEvent(emails: string[]) {
  const { eventId } = await buildEvent(a);
  await state.db.withTenant(a, async (tx) => {
    await tx.event.updateMany({ where: { id: eventId }, data: { access: "list" } });
    await tx.voter.createMany({
      data: emails.map((email) => ({
        organizationId: a.organizationId,
        eventId,
        email,
        name: email.split("@")[0],
      })),
    });
  });
  await open(a, eventId);
  return eventId;
}

const queue = (tenant: TestTenant, eventId: string, kind: "invite" | "reminder") =>
  state.db.withTenant(tenant, (tx) => queueMessages(tx, a.organizationId, eventId, kind));

describe("voter messages", () => {
  it("queues each person once, to their own organization only", async () => {
    const eventId = await listEvent(["one@club.org", "two@club.org"]);
    expect(await getMessageSummary(a, eventId)).toMatchObject({ waiting: 2, toInvite: 2, sent: 0 });
    expect(await getMessageSummary(b, eventId)).toMatchObject({ waiting: 0, toInvite: 0 });
    // The other organization sees nobody to write to, even naming this event.
    expect(await queue(b, eventId, "invite")).toBe(0);
    expect(await queue(a, eventId, "invite")).toBe(2);
    expect(await queue(a, eventId, "invite")).toBe(0);
    // Another organization's context cannot take these from the queue.
    const stolen = await state.db.withTenant(
      b,
      (tx) => tx.$queryRaw<unknown[]>`SELECT * FROM claim_voter_messages(10)`,
    );
    expect(stolen).toEqual([]);

    const batch = await claimMessages(10);
    expect(batch.map((m) => m.email).sort()).toEqual(["one@club.org", "two@club.org"]);
    expect(await claimMessages(10)).toEqual([]);
    await finishMessage(batch[0].org_id, batch[0].message_id, { sent: true, retry: false, error: null });
    await finishMessage(batch[1].org_id, batch[1].message_id, { sent: false, retry: true, error: "busy" });
    expect(await getMessageSummary(a, eventId)).toMatchObject({ sent: 1, queued: 1, failed: 0 });
    // A message worth retrying comes round again.
    expect(await claimMessages(10)).toHaveLength(1);
  });

  it("does not let the application rewrite the queue, and drops messages once voting ends", async () => {
    const eventId = await listEvent(["three@club.org"]);
    await queue(a, eventId, "invite");
    await expect(
      state.db.withTenant(a, (tx) => tx.voterMessage.updateMany({ data: { status: "sent" } })),
    ).rejects.toThrow();
    await runCommand(a, eventId, "close");
    expect((await claimMessages(50)).filter((m) => m.email === "three@club.org")).toEqual([]);
    expect(await getMessageSummary(a, eventId)).toMatchObject({ queued: 0, failed: 1 });
  });

  it("exports and erases a list for its own organization, only after the results are final", async () => {
    const eventId = await listEvent(["four@club.org"]);
    expect(await listVotersForExport(a, eventId)).toMatchObject([{ email: "four@club.org", voted: false }]);
    expect(await listVotersForExport(b, eventId)).toEqual([]);
    const erase = (tenant: TestTenant, id = eventId) => state.db.withTenant(tenant, (tx) => eraseVoterDetails(tx, id));
    expect(await erase(a)).toBe(-1);
    await runCommand(a, eventId, "close");
    await runCommand(a, eventId, "finalize");
    expect(await erase(b)).toBe(-1);
    expect(await erase(a, randomUUID())).toBe(-1);
    expect(await erase(a)).toBe(0);
    expect(await erase(a)).toBe(-1);
    expect(await listVotersForExport(a, eventId)).toMatchObject([{ name: "", email: null }]);
    const stored = await state.db.withTenant(a, (tx) => tx.voter.findMany({ where: { eventId } }));
    expect(JSON.stringify(stored)).not.toContain("four@club.org");
  });
});
