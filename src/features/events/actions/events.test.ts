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
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));

import {
  addChoiceWithPhotoAction,
  addContestAction,
  duplicateContestAction,
  reorderContestsAction,
  removeOptionImageAction,
  reorderOptionsAction,
  saveOptionAction,
  setWithdrawnAction,
  updateContestAction,
} from "./ballot";
import {
  createEventAction,
  duplicateEventAction,
  runCommandAction,
  setChoiceLayoutAction,
  updateEligibilityAction,
} from "./events";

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
const signIn = (tenant: TestTenant, plan: "free" | "pro" = "pro") => {
  who.access = { ...tenant, role: "owner", organization: { plan, timeZone: "Asia/Manila" } };
};

describe("event actions", () => {
  it("creates an event, builds its ballot and opens it", async () => {
    signIn(a);
    await expect(createEventAction({}, form({ name: "Club poll", template: "blank" }))).rejects.toThrow(
      /REDIRECT:\/events\/.+\/builder/,
    );
    const event = await state.db.withTenant(a, (tx) => tx.event.findFirstOrThrow({ where: { name: "Club poll" } }));

    expect((await runCommandAction(event.id, "open")).error).toMatch(/Not ready/);
    await addContestAction(event.id, "single");
    const contest = await state.db.withTenant(a, (tx) => tx.contest.findFirstOrThrow({ where: { eventId: event.id } }));
    expect(await saveOptionAction(event.id, contest.id, null, {}, form({ name: "Ana\nBen\n" }))).toMatchObject({
      saved: true,
    });
    expect(await state.db.withTenant(a, (tx) => tx.option.count({ where: { contestId: contest.id } }))).toBe(2);
    expect(await runCommandAction(event.id, "open")).toEqual({ saved: true });

    expect((await saveOptionAction(event.id, contest.id, null, {}, form({ name: "Cy" }))).error).toMatch(/locked/);
    const ana = await state.db.withTenant(a, (tx) => tx.option.findFirstOrThrow({ where: { name: "Ana" } }));
    expect(await setWithdrawnAction(event.id, ana.id, true)).toEqual({ saved: true });

    signIn(b);
    expect((await runCommandAction(event.id, "close")).error).toMatch(/no longer exists/);
  });

  it("reorders and copies questions and choices, only with the ballot's own ids", async () => {
    signIn(a);
    await expect(createEventAction({}, form({ name: "Order test", template: "blank" }))).rejects.toThrow(/REDIRECT/);
    const event = await state.db.withTenant(a, (tx) => tx.event.findFirstOrThrow({ where: { name: "Order test" } }));
    const titles = () =>
      state.db.withTenant(a, (tx) =>
        tx.contest.findMany({ where: { eventId: event.id }, orderBy: { position: "asc" } }),
      );

    const first = await addContestAction(event.id, "single");
    const second = await addContestAction(event.id, "yes_no");
    // Dropped at the top.
    const third = await addContestAction(event.id, "multiple", 0);
    expect((await titles()).map((c) => c.id)).toEqual([third.id, first.id, second.id]);
    expect(await reorderContestsAction(event.id, [second.id!, first.id!, third.id!])).toEqual({ saved: true });
    expect((await titles()).map((c) => c.id)).toEqual([second.id, first.id, third.id]);
    expect((await reorderContestsAction(event.id, [second.id!, first.id!])).error).toMatch(/changed/);

    await saveOptionAction(event.id, first.id!, null, {}, form({ name: "Ana\nBen" }));
    const options = () =>
      state.db.withTenant(a, (tx) =>
        tx.option.findMany({ where: { contestId: first.id }, orderBy: { position: "asc" } }),
      );
    const [ana, ben] = await options();
    expect(await reorderOptionsAction(event.id, first.id!, [ben.id, ana.id])).toEqual({ saved: true });
    expect((await options()).map((o) => o.name)).toEqual(["Ben", "Ana"]);

    const copy = await duplicateContestAction(event.id, first.id!);
    expect((await titles()).map((c) => c.id)).toEqual([second.id, first.id, copy.id, third.id]);
    expect(await state.db.withTenant(a, (tx) => tx.option.count({ where: { contestId: copy.id } }))).toBe(2);

    expect(
      await updateContestAction(event.id, copy.id!, {
        title: "Now a motion",
        description: "",
        method: "yes_no",
        minChoices: 1,
        maxChoices: 1,
        maxScore: 5,
        allowAbstain: true,
      }),
    ).toEqual({ saved: true });
    const answers = await state.db.withTenant(a, (tx) => tx.option.findMany({ where: { contestId: copy.id } }));
    expect(answers.map((o) => o.name).sort()).toEqual(["No", "Yes"]);

    signIn(b);
    expect((await reorderContestsAction(event.id, [second.id!])).error).toMatch(/no longer exists/);
  });

  it("holds the free plan to its limits", async () => {
    signIn(b, "free");
    await state.db.client.organization.update({ where: { id: b.organizationId }, data: { plan: "free" } });
    await expect(createEventAction({}, form({ name: "First", template: "blank" }))).rejects.toThrow(/REDIRECT/);
    expect((await createEventAction({}, form({ name: "Second", template: "blank" }))).error).toMatch(/Free plan/);
    const event = await state.db.withTenant(b, (tx) => tx.event.findFirstOrThrow({}));
    const ranked = await addContestAction(event.id, "ranked");
    expect(ranked.error).toMatch(/Starter plan/);
  });

  it("copies an event's ballot and rules into a new draft, without its ballots", async () => {
    signIn(a);
    await expect(createEventAction({}, form({ name: "Annual meeting", template: "resolution" }))).rejects.toThrow(
      /REDIRECT/,
    );
    const event = await state.db.withTenant(a, (tx) =>
      tx.event.findFirstOrThrow({ where: { name: "Annual meeting" } }),
    );
    expect(
      await updateEligibilityAction(event.id, {}, form({ access: "account", allowedDomains: "", quorum: "12" })),
    ).toMatchObject({ saved: true });
    expect(
      (await updateEligibilityAction(event.id, {}, form({ access: "account", allowedDomains: "", quorum: "-1" })))
        .fieldErrors?.quorum,
    ).toMatch(/whole number/);

    signIn(b);
    expect((await duplicateEventAction(event.id, false)).error).toMatch(/no longer exists/);
    signIn(a);
    await expect(duplicateEventAction(event.id, false)).rejects.toThrow(/REDIRECT:\/events\/.+\/builder/);
    const copy = await state.db.withTenant(a, (tx) =>
      tx.event.findFirstOrThrow({
        where: { name: "Annual meeting (copy)" },
        include: { contests: { include: { options: true } } },
      }),
    );
    expect(copy).toMatchObject({ state: "draft", quorum: 12, closesAt: null });
    expect(copy.slug).not.toBe(event.slug);
    expect(copy.contests).toMatchObject([{ method: "yes_no", passRule: "majority" }]);
    expect(copy.contests[0].options).toHaveLength(2);
  });

  it("refuses a closing time it cannot read", async () => {
    signIn(a);
    const event = await state.db.withTenant(a, (tx) => tx.event.findFirstOrThrow({}));
    expect((await runCommandAction(event.id, "reopen", { closesAt: "next week", reason: "Because" })).error).toMatch(
      /closing time/,
    );
  });

  it("adds a choice from a photo, removes the photo, and refuses a file that is not one", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    signIn(a);
    await expect(createEventAction({}, form({ name: "Photo poll", template: "blank" }))).rejects.toThrow(/REDIRECT/);
    const event = await state.db.withTenant(a, (tx) => tx.event.findFirstOrThrow({ where: { name: "Photo poll" } }));
    await addContestAction(event.id, "single");
    const contest = await state.db.withTenant(a, (tx) => tx.contest.findFirstOrThrow({ where: { eventId: event.id } }));
    const withPhoto = (bytes: number[]) => {
      const data = form({ name: "Ana" });
      data.set("photo", new File([new Uint8Array(bytes)], "ana.png", { type: "image/png" }));
      return data;
    };
    const options = () => state.db.withTenant(a, (tx) => tx.option.findMany({ where: { contestId: contest.id } }));

    expect((await addChoiceWithPhotoAction(event.id, contest.id, withPhoto([1, 2, 3]))).error).toMatch(/PNG, JPEG/);
    expect(await options()).toHaveLength(0);

    signIn(b);
    const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0];
    expect((await addChoiceWithPhotoAction(event.id, contest.id, withPhoto(png))).error).toMatch(/no longer exists/);
    signIn(a);
    expect(await addChoiceWithPhotoAction(event.id, contest.id, withPhoto(png))).toMatchObject({ saved: true });
    const [ana] = await options();
    expect(ana).toMatchObject({ name: "Ana" });
    expect(ana.imagePath).toMatch(/option-.+\.png$/);
    expect(await removeOptionImageAction(event.id, ana.id)).toMatchObject({ saved: true });
    expect((await options())[0].imagePath).toBeNull();

    expect(await setChoiceLayoutAction(event.id, "list")).toEqual({ saved: true });
    expect((await setChoiceLayoutAction(event.id, "mosaic")).error).toMatch(/photo cards or a list/);
    const saved = await state.db.withTenant(a, (tx) => tx.event.findFirstOrThrow({ where: { id: event.id } }));
    expect(saved.page).toMatchObject({ choiceLayout: "list" });
    vi.unstubAllEnvs();
  });
});
