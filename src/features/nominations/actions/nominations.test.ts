import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { runCommand, setSchedule } from "@/features/events/services/events";

import { state, twoTenants } from "../../../../test/mock-tenant";
import { startTestDatabase, type TestTenant } from "../../../../test/test-database";
import { buildEvent } from "../../../../test/voting-fixture";

vi.mock("@/server/tenant", async () => (await import("../../../../test/mock-tenant")).tenantMock);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));
const who = vi.hoisted(() => ({ access: null as unknown, user: null as unknown }));
vi.mock("@/lib/auth/dal", () => ({
  requireTenant: async () => who.access,
  getCurrentUser: async () => who.user,
}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));

import { getEvent } from "@/features/events/repository/events";

import { getNominationEvent, listNominations, listOwnNominations } from "../repository/nominations";
import { decideNominationAction, fileNominationAction, saveNominationSettingsAction } from "./nominations";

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
  who.access = { ...tenant, role: "owner", organization: { plan: "pro", timeZone: "Asia/Manila" } };
};
const visitor = (email: string) => {
  const user = { id: randomUUID(), email, name: "Visitor" };
  who.user = user;
  return user;
};
const setAccess = (eventId: string, data: { access: string; allowedDomains?: string[] }) =>
  state.db.withTenant(a, (tx) => tx.event.updateMany({ where: { id: eventId }, data }));
const switchOn = (eventId: string, closesAt = "") =>
  saveNominationSettingsAction(eventId, {}, form({ open: "on", closesAt }));

async function takingNames() {
  signIn(a);
  const built = await buildEvent(a);
  expect(await switchOn(built.eventId)).toMatchObject({ saved: true });
  return { ...built, contest: built.contests.find((c) => c.method === "single")! };
}
const file = (slug: string, contestId: string, name: string, extra: Record<string, string> = {}) =>
  fileNominationAction(
    slug,
    {},
    form({ contestId, name, subtitle: "BSIT 3", statement: "Runs the robotics club.", agreed: "on", ...extra }),
  );

describe("filing a nomination", () => {
  it("needs a signed-in person, consent, an open draft and a real question", async () => {
    const { slug, contest, contests, eventId } = await takingNames();
    who.user = null;
    expect((await file(slug, contest.id, "Ana")).error).toMatch(/Sign in/);
    const ana = visitor("ana@school.edu");
    expect((await file(slug, contest.id, "Ana", { agreed: "" })).fieldErrors?.agreed).toMatch(/agrees/);
    const motion = contests.find((c) => c.method === "yes_no")!;
    expect((await file(slug, motion.id, "Ana")).error).toMatch(/Check the question/);
    expect(await file(slug, contest.id, "Maria Santos")).toMatchObject({ saved: true });
    expect((await file(slug, contest.id, "maria santos")).error).toMatch(/already nominated/);
    expect(await listOwnNominations(a.organizationId, eventId, ana.id)).toMatchObject([
      { name: "Maria Santos", question: "single", status: "pending" },
    ]);
    expect(await listOwnNominations(a.organizationId, eventId, randomUUID())).toEqual([]);

    for (const name of ["Two", "Three", "Four", "Five"]) await file(slug, contest.id, name);
    expect((await file(slug, contest.id, "Six")).error).toMatch(/most one person/);
  });

  it("is limited to the people who may vote", async () => {
    const { slug, contest, eventId } = await takingNames();
    await setAccess(eventId, { access: "domain", allowedDomains: ["school.edu"] });
    visitor("someone@gmail.com");
    expect((await file(slug, contest.id, "Ana")).error).toMatch(/can vote/);
    visitor("someone@school.edu");
    expect(await file(slug, contest.id, "Ana")).toMatchObject({ saved: true });

    await setAccess(eventId, { access: "list", allowedDomains: [] });
    visitor("listed@school.edu");
    expect((await file(slug, contest.id, "Ben")).error).toMatch(/can vote/);
    await state.db.withTenant(a, (tx) =>
      tx.voter.create({ data: { organizationId: a.organizationId, eventId, email: "listed@school.edu" } }),
    );
    expect(await file(slug, contest.id, "Ben")).toMatchObject({ saved: true });

    await setAccess(eventId, { access: "code" });
    expect(await getNominationEvent(slug)).toBeNull();
    signIn(a);
    expect((await switchOn(eventId)).error).toMatch(/access codes/);
  });

  it("stops at the closing time and when the event leaves draft", async () => {
    const { slug, contest, eventId } = await takingNames();
    visitor("ana@school.edu");
    expect((await switchOn(eventId, "2020-01-01T08:00")).fieldErrors?.closesAt).toMatch(/passed/);
    await state.db.withTenant(a, (tx) =>
      tx.event.updateMany({ where: { id: eventId }, data: { nominationsCloseAt: new Date(Date.now() - 1000) } }),
    );
    expect((await file(slug, contest.id, "Late")).error).toMatch(/closed/);
    // Past its closing time, the draft's page is gone too.
    expect(await getNominationEvent(slug)).toBeNull();
    await state.db.withTenant(a, (tx) =>
      tx.event.updateMany({ where: { id: eventId }, data: { nominationsCloseAt: null } }),
    );

    await setSchedule(a, eventId, {
      opensAt: new Date(Date.now() + 3_600_000),
      closesAt: new Date(Date.now() + 7_200_000),
      reason: "",
    });
    expect((await file(slug, contest.id, "Late")).error).toMatch(/closed/);
    // Scheduling ends nominations for good: going back to draft does not quietly reopen them.
    await runCommand(a, eventId, "unschedule");
    expect(await getNominationEvent(slug)).toBeNull();
  });

  it("cannot be written or rewritten around the function", async () => {
    const { slug, contest, eventId } = await takingNames();
    visitor("ana@school.edu");
    await file(slug, contest.id, "Ana");
    const row = { organizationId: a.organizationId, eventId, contestId: contest.id, name: "Forged" };
    await expect(state.db.withTenant(a, (tx) => tx.nomination.create({ data: row }))).rejects.toThrow();
    await expect(
      state.db.withTenant(a, (tx) => tx.nomination.updateMany({ data: { name: "Changed" } })),
    ).rejects.toThrow();
  });
});

describe("deciding", () => {
  it("adds an accepted name to the ballot once, keeps a declined one off, and stops when voting opens", async () => {
    const { slug, contest, contests, eventId, read } = await takingNames();
    visitor("ana@school.edu");
    for (const name of ["Maria", "Juan", "Pedro"]) await file(slug, contest.id, name);
    expect((await getEvent(a, eventId))!.pendingNominations).toBe(3);
    const rows = await listNominations(a, eventId);
    const idOf = (name: string) => rows.find((r) => r.name === name)!.id;
    expect(rows[0].filedBy).toBe("ana@school.edu");

    signIn(b);
    expect((await decideNominationAction(eventId, idOf("Maria"), "accept")).error).toMatch(/no longer exists/);
    expect(await listNominations(b, eventId)).toEqual([]);

    signIn(a);
    expect(await decideNominationAction(eventId, idOf("Maria"), "accept")).toMatchObject({ saved: true });
    expect((await decideNominationAction(eventId, idOf("Maria"), "accept")).error).toMatch(/Already accepted/);
    expect(await decideNominationAction(eventId, idOf("Juan"), "decline")).toMatchObject({ saved: true });
    const choices = (await read()).find((c) => c.id === contest.id)!.options;
    expect(choices.map((o) => o.name)).toEqual([...contest.options.map((o) => o.name), "Maria"]);
    expect(choices.at(-1)).toMatchObject({ subtitle: "BSIT 3", description: "Runs the robotics club." });
    expect(contests.length).toBeGreaterThan(0);

    // Removing the choice leaves the record of what was filed.
    await state.db.withTenant(a, (tx) => tx.option.deleteMany({ where: { id: choices.at(-1)!.id } }));
    const maria = (await listNominations(a, eventId)).find((r) => r.name === "Maria")!;
    expect(maria).toMatchObject({ status: "accepted", onBallot: false });
    // Taken off the ballot by mistake, it can be accepted again.
    expect(await decideNominationAction(eventId, maria.id, "accept")).toMatchObject({ saved: true });

    await runCommand(a, eventId, "open");
    expect((await decideNominationAction(eventId, idOf("Pedro"), "accept")).error).toMatch(/locked/);

    await runCommand(a, eventId, "close");
    await runCommand(a, eventId, "finalize");
    await state.db.withTenant(a, (tx) => tx.$executeRaw`SELECT erase_voter_details(${eventId}::uuid)`);
    expect((await listNominations(a, eventId)).map((r) => r.filedBy)).toEqual([null, null, null]);
  });
});
