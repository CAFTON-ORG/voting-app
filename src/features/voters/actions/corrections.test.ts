import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { runCommand } from "@/features/events/services/events";

import { state, twoTenants } from "../../../../test/mock-tenant";
import { startTestDatabase, type TestTenant } from "../../../../test/test-database";
import { ballotFor, buildEvent, open } from "../../../../test/voting-fixture";

vi.mock("@/server/tenant", async () => (await import("../../../../test/mock-tenant")).tenantMock);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));
const who = vi.hoisted(() => ({ access: null as unknown }));
vi.mock("@/lib/auth/dal", () => ({ requireTenant: async () => who.access }));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
const mail = vi.hoisted(() => ({
  sent: [] as { to: string; subject: string; text: string }[],
  later: [] as unknown[],
}));
vi.mock("next/server", () => ({ after: (task: () => Promise<unknown>) => mail.later.push(task) }));
vi.mock("@/server/mailer", () => ({
  isMailConfigured: () => true,
  sendMail: async (message: { to: string; subject: string; text: string }) => {
    mail.sent.push(message);
    return { status: "sent" };
  },
}));

import { writeBallot } from "@/features/public-voting/repository/public";

import { getMessageSummary } from "../repository/messages";
import { hashCode } from "../services/codes";
import { messageVotersAction } from "./messages";
import { addVotersAction, renewCodeAction, updateVoterAction } from "./voters";

let a: TestTenant;
let b: TestTenant;

beforeAll(async () => {
  state.db = await startTestDatabase();
  ({ a, b } = await twoTenants());
}, 90_000);
afterAll(() => state.db?.stop());

const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
};
const signIn = (tenant: TestTenant) => {
  who.access = { ...tenant, role: "owner", organization: { plan: "pro" } };
};

async function eventFor(access: "list" | "code", voters: string) {
  signIn(a);
  const built = await buildEvent(a);
  await state.db.withTenant(a, (tx) => tx.event.updateMany({ where: { id: built.eventId }, data: { access } }));
  const added = await addVotersAction(built.eventId, {}, form({ voters, count: "0" }));
  const rows = await state.db.withTenant(a, (tx) =>
    tx.voter.findMany({ where: { eventId: built.eventId }, orderBy: { name: "asc" } }),
  );
  return { ...built, rows, codes: added.codes ?? [] };
}

/** A ballot cast with an address, as the public page would. */
const vote = (eventId: string, contests: Parameters<typeof ballotFor>[0], email: string, receipt: string) =>
  writeBallot({
    organizationId: a.organizationId,
    eventId,
    userId: crypto.randomUUID(),
    email,
    codeHash: null,
    receiptHash: receipt,
    selections: ballotFor(contests),
  });

describe("correcting a voter", () => {
  it("fixes a typo, refuses a duplicate, and leaves someone who has voted alone", async () => {
    const { eventId, contests, rows } = await eventFor("list", "Ana, ana@club.org\nBen, bne@club.org");
    const [ana, ben] = rows;
    const save = (id: string, email: string) =>
      updateVoterAction(eventId, id, {}, form({ name: "Ben Cruz", email, group: "A" }));

    expect((await save(ben.id, "ana@club.org")).error).toMatch(/already has that email/);
    expect((await save(ben.id, "")).error).toMatch(/needs an email/);
    expect(await save(ben.id, "Ben@club.org")).toMatchObject({ saved: true });
    await open(a, eventId);
    // Once voting is open, an address cannot be swapped for someone else's; a name can still be fixed.
    expect((await save(ana.id, "carl@club.org")).error).toMatch(/fixed once voting/);
    expect(
      await updateVoterAction(eventId, ana.id, {}, form({ name: "Ana Reyes", email: "ana@club.org", group: "" })),
    ).toMatchObject({ saved: true });
    expect(await vote(eventId, contests, "ben@club.org", "r".repeat(64))).toBe("ok");
    expect((await save(ben.id, "other@club.org")).error).toMatch(/has voted/);

    signIn(b);
    expect((await save(ana.id, "x@club.org")).error).toMatch(/no longer exists/);
  });

  it("replaces one person's code and nobody else's", async () => {
    const { eventId, contests, rows, codes } = await eventFor("code", "Ana\nBen");
    await open(a, eventId);
    const renewed = await renewCodeAction(eventId, rows[0].id);
    expect(renewed.codes).toHaveLength(1);
    const cast = (code: string, receipt: string) =>
      writeBallot({
        organizationId: a.organizationId,
        eventId,
        userId: null,
        email: null,
        codeHash: hashCode(eventId, code),
        receiptHash: receipt,
        selections: ballotFor(contests),
      });
    const anaOld = codes.find((c) => c.name === "Ana")!.code;
    const benOld = codes.find((c) => c.name === "Ben")!.code;
    expect(await cast(anaOld, "1".repeat(64))).toBe("not_eligible");
    expect(await cast(renewed.codes![0].code, "2".repeat(64))).toBe("ok");
    expect(await cast(benOld, "3".repeat(64))).toBe("ok");
    expect((await renewCodeAction(eventId, rows[0].id)).error).toMatch(/has voted/);
  });
});

describe("telling voters the results", () => {
  it("waits for final, published results, and writes only to voters when only they may read them", async () => {
    const { eventId, contests } = await eventFor("list", "Cy, cy@club.org\nDee, dee@club.org");
    await open(a, eventId);
    await vote(eventId, contests, "cy@club.org", "c".repeat(64));
    expect((await messageVotersAction(eventId, "results")).error).toMatch(/final/);
    await runCommand(a, eventId, "close");
    await runCommand(a, eventId, "finalize");
    expect((await messageVotersAction(eventId, "results")).error).toMatch(/team only/);

    await state.db.withTenant(a, (tx) =>
      tx.event.updateMany({ where: { id: eventId }, data: { resultsVisibility: "voters" } }),
    );
    expect((await getMessageSummary(a, eventId)).toAnnounce).toBe(1);
    mail.sent.length = 0;
    expect(await messageVotersAction(eventId, "results")).toMatchObject({ message: "Sending 1 email." });
    await (mail.later.pop() as () => Promise<unknown>)();
    expect(mail.sent).toMatchObject([{ to: "cy@club.org" }]);
    expect(mail.sent[0].subject).toMatch(/^Results:/);
    expect(mail.sent[0].text).toContain("/results");
    expect((await messageVotersAction(eventId, "results")).error).toMatch(/been sent/);
  });
});
