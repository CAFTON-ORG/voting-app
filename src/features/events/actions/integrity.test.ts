import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { state, twoTenants } from "../../../../test/mock-tenant";
import { createTestTenant, startTestDatabase, type TestTenant } from "../../../../test/test-database";
import { buildEvent, open } from "../../../../test/voting-fixture";

vi.mock("@/server/tenant", async () => (await import("../../../../test/mock-tenant")).tenantMock);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));
const who = vi.hoisted(() => ({ access: null as unknown }));
vi.mock("@/lib/auth/dal", () => ({ requireTenant: async () => who.access }));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));

import { advanceEvents, getEvent } from "../repository/events";
import { missedOpening } from "../rules/state";
import { runCommand } from "../services/events";
import { setWithdrawnAction } from "./ballot";
import { runCommandAction, setArchivedAction } from "./events";

let a: TestTenant;

beforeAll(async () => {
  state.db = await startTestDatabase();
  ({ a } = await twoTenants());
}, 90_000);
afterAll(() => state.db?.stop());

const signIn = (tenant: TestTenant, plan: "free" | "pro" = "pro") => {
  who.access = { ...tenant, role: "owner", organization: { plan, timeZone: "Asia/Manila" } };
};
const hour = 3_600_000;

describe("rules that keep a vote answerable", () => {
  it("refuses a withdrawal that would leave a question nobody can answer, in the app and in the database", async () => {
    signIn(a);
    const { eventId, contests } = await buildEvent(a);
    await open(a, eventId);
    const single = contests.find((c) => c.method === "single")!;
    const motion = contests.find((c) => c.method === "yes_no")!;
    const [first, second, last] = single.options;

    expect((await setWithdrawnAction(eventId, motion.options[0].id, true)).error).toMatch(/both answers/);
    expect(await setWithdrawnAction(eventId, first.id, true)).toEqual({ saved: true });
    expect(await setWithdrawnAction(eventId, second.id, true)).toEqual({ saved: true });
    expect((await setWithdrawnAction(eventId, last.id, true)).error).toMatch(/no longer answer/);

    // The database holds the same line for anything that reaches it another way.
    for (const id of [last.id, motion.options[0].id])
      await expect(
        state.db.withTenant(a, (tx) => tx.option.updateMany({ where: { id }, data: { withdrawnAt: new Date() } })),
      ).rejects.toThrow();

    // Putting a choice back is always allowed.
    expect(await setWithdrawnAction(eventId, first.id, false)).toEqual({ saved: true });
  });

  it("will not reopen with a question that can no longer be answered", async () => {
    signIn(a);
    const { eventId, contests } = await buildEvent(a);
    await open(a, eventId);
    await runCommand(a, eventId, "close");
    for (const option of contests.find((c) => c.method === "single")!.options)
      await setWithdrawnAction(eventId, option.id, true);
    await expect(
      runCommand(a, eventId, "reopen", { reason: "Late voters", closesAt: new Date(Date.now() + hour) }),
    ).rejects.toThrow(/enough choices/);
  });
});

describe("opening", () => {
  it("opens a scheduled list vote only once somebody on the list can vote", async () => {
    const { eventId } = await buildEvent(a);
    await state.db.withTenant(a, (tx) =>
      tx.event.updateMany({
        where: { id: eventId },
        data: {
          access: "list",
          state: "scheduled",
          opensAt: new Date(Date.now() - hour),
          closesAt: new Date(Date.now() + hour),
        },
      }),
    );
    const advance = () => state.db.withTenant(a, (tx) => advanceEvents(tx, eventId));
    const read = () => getEvent(a, eventId);

    await advance();
    const waiting = (await read())!;
    expect(waiting.state).toBe("scheduled");
    expect(missedOpening(waiting)).toBe(true);

    // A voter with no address cannot sign in, so does not count.
    await state.db.withTenant(a, (tx) =>
      tx.voter.create({ data: { organizationId: a.organizationId, eventId, codeHash: "a".repeat(64) } }),
    );
    expect(await read()).toMatchObject({ state: "scheduled", voterCount: 1, usableVoters: 0 });
    await expect(runCommand(a, eventId, "open")).rejects.toThrow(/email addresses/);

    await state.db.withTenant(a, (tx) =>
      tx.voter.create({ data: { organizationId: a.organizationId, eventId, email: "ana@club.org" } }),
    );
    expect(await read()).toMatchObject({ state: "open", usableVoters: 1 });
  });

  it("returns a scheduled vote to draft when its whole window passes without it opening", async () => {
    const { eventId } = await buildEvent(a);
    await state.db.withTenant(a, (tx) =>
      tx.event.updateMany({
        where: { id: eventId },
        data: {
          access: "list",
          state: "scheduled",
          opensAt: new Date(Date.now() - 2 * hour),
          closesAt: new Date(Date.now() - hour),
        },
      }),
    );
    expect(await getEvent(a, eventId)).toMatchObject({ state: "draft" });
  });
});

describe("withdrawing from a ranked question", () => {
  it("keeps the two choices a ranking needs", async () => {
    signIn(a);
    const { eventId, contests } = await buildEvent(a);
    await open(a, eventId);
    const [first, second] = contests.find((c) => c.method === "ranked")!.options;
    expect(await setWithdrawnAction(eventId, first.id, true)).toEqual({ saved: true });
    expect((await setWithdrawnAction(eventId, second.id, true)).error).toMatch(/no longer answer/);
    await expect(
      state.db.withTenant(a, (tx) =>
        tx.option.updateMany({ where: { id: second.id }, data: { withdrawnAt: new Date() } }),
      ),
    ).rejects.toThrow();
  });
});

describe("archived events", () => {
  it("count against the plan when restored, and cannot be run while archived", async () => {
    const club = await createTestTenant(state.db, `free-${Date.now().toString(36)}`, "free");
    signIn(club, "free");
    const first = await buildEventOnFree(club);
    await open(club, first);
    await runCommand(club, first, "close");
    expect(await setArchivedAction(first, true)).toEqual({ saved: true });
    expect((await runCommandAction(first, "finalize")).error).toMatch(/archived/);

    await buildEventOnFree(club);
    expect((await setArchivedAction(first, false)).error).toMatch(/Free plan/);
  });
});

/** The fixture uses every kind of question, which the Free plan does not include, so this one has a single poll. */
async function buildEventOnFree(tenant: TestTenant) {
  const { createEvent } = await import("../services/events");
  const eventId = await createEvent(tenant, `Poll ${Math.random().toString(36).slice(2, 8)}`, "blank");
  await state.db.withTenant(tenant, async (tx) => {
    const organizationId = tenant.organizationId;
    const contest = await tx.contest.create({ data: { organizationId, eventId, title: "Q", method: "single" } });
    await tx.option.createMany({
      data: ["A", "B"].map((name, position) => ({
        organizationId,
        eventId,
        contestId: contest.id,
        name,
        position,
      })),
    });
  });
  return eventId;
}
