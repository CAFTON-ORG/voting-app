import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { state, twoTenants } from "../../../../test/mock-tenant";
import { startTestDatabase, type TestTenant } from "../../../../test/test-database";

vi.mock("@/server/tenant", async () => (await import("../../../../test/mock-tenant")).tenantMock);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));
const who = vi.hoisted(() => ({ access: null as unknown }));
vi.mock("@/lib/auth/dal", () => ({ requireTenant: async () => who.access }));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
const mail = vi.hoisted(() => ({ ready: false, sent: [] as { to: string; text: string }[], later: [] as unknown[] }));
vi.mock("next/server", () => ({ after: (task: () => Promise<unknown>) => mail.later.push(task) }));
vi.mock("@/server/mailer", () => ({
  isMailConfigured: () => mail.ready,
  sendMail: async (message: { to: string; text: string }) => {
    mail.sent.push(message);
    return { status: "sent" };
  },
}));

import { buildEvent } from "../../../../test/voting-fixture";
import { messageVotersAction } from "./messages";
import { addVotersAction, eraseVoterDetailsAction, reissueCodesAction, removeVoterAction } from "./voters";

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

describe("voter actions", () => {
  it("adds code voters, shows each code once and stores only hashes", async () => {
    const { eventId } = await buildEvent(a);
    await state.db.withTenant(a, (tx) => tx.event.updateMany({ where: { id: eventId }, data: { access: "code" } }));
    who.access = { ...a, role: "owner", organization: { plan: "pro" } };

    const added = await addVotersAction(eventId, {}, form({ voters: "Maria\nJuan", count: "0" }));
    expect(added.codes).toHaveLength(2);
    const stored = await state.db.withTenant(a, (tx) => tx.voter.findMany({ where: { eventId } }));
    for (const voter of stored) expect(voter.codeHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(stored)).not.toContain(added.codes![0].code.replace("-", ""));

    const again = await reissueCodesAction(eventId);
    expect(again.codes).toHaveLength(2);
    expect(await removeVoterAction(eventId, stored[0].id)).toEqual({ saved: true });

    who.access = { ...b, role: "owner", organization: { plan: "pro" } };
    expect((await addVotersAction(eventId, {}, form({ voters: "X" }))).error).toMatch(/no longer exists/);
  });

  it("emails listed voters once, and says when email is not set up", async () => {
    const { eventId } = await buildEvent(a);
    await state.db.withTenant(a, (tx) => tx.event.updateMany({ where: { id: eventId }, data: { access: "list" } }));
    who.access = { ...a, role: "owner", organization: { plan: "pro" } };
    await addVotersAction(eventId, {}, form({ voters: "Ana, ana@club.org\nBen, ben@club.org" }));

    expect((await messageVotersAction(eventId, "invite")).error).toMatch(/not set up/);
    mail.ready = true;
    expect((await messageVotersAction(eventId, "invite")).error).toMatch(/scheduled or open/);
    await state.db.withTenant(a, (tx) => tx.event.updateMany({ where: { id: eventId }, data: { state: "open" } }));
    expect(await messageVotersAction(eventId, "invite")).toMatchObject({ message: "Sending 2 emails." });
    await (mail.later.pop() as () => Promise<unknown>)();
    expect(mail.sent.map((m) => m.to).sort()).toEqual(["ana@club.org", "ben@club.org"]);
    expect(mail.sent[0].text).toContain("/vote/");
    expect((await messageVotersAction(eventId, "invite")).error).toMatch(/already been invited/);
    expect((await messageVotersAction(eventId, "shout")).error).toMatch(/Unknown/);

    who.access = { ...b, role: "owner", organization: { plan: "pro" } };
    expect((await messageVotersAction(eventId, "reminder")).error).toMatch(/no longer exists/);
  });

  it("erases details only from an event with final results", async () => {
    const { eventId } = await buildEvent(a);
    who.access = { ...a, role: "owner", organization: { plan: "pro" } };
    expect((await eraseVoterDetailsAction(eventId)).error).toMatch(/after the results are final/);
    expect((await eraseVoterDetailsAction("nonsense")).error).toMatch(/no longer exists/);
  });
});
