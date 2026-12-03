import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { state, twoTenants } from "../../../../test/mock-tenant";
import { startTestDatabase, type TestTenant } from "../../../../test/test-database";
import { buildEvent } from "../../../../test/voting-fixture";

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
// Files stay in memory: a test must never write into the folder the running app keeps photos in.
const files = vi.hoisted(() => new Set<string>());
vi.mock("@/server/local-media", () => ({ isLocalMediaEnabled: () => true }));
vi.mock("@/server/photo-store", () => ({
  photoStore: async () => ({
    save: async (path: string) => Boolean(files.add(path)),
    remove: async (path: string) => void files.delete(path),
  }),
}));

import { DEFAULT_PAGE, parsePage } from "../rules/page";
import { removeCoverAction, uploadCoverAction } from "./cover";
import { duplicateEventAction, updatePageAction } from "./events";

let a: TestTenant;
let b: TestTenant;

beforeAll(async () => {
  state.db = await startTestDatabase();
  ({ a, b } = await twoTenants());
}, 90_000);
afterAll(() => state.db?.stop());

const signIn = (tenant: TestTenant) => {
  who.access = { ...tenant, role: "owner", organization: { plan: "pro" } };
};
const photo = () => {
  const data = new FormData();
  data.set("photo", new File([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], "c.jpg", { type: "image/jpeg" }));
  return data;
};
const coverOf = async (id: string) =>
  parsePage((await state.db.withTenant(a, (tx) => tx.event.findFirstOrThrow({ where: { id } }))).page).cover;

describe("cover photo", () => {
  it("is set by upload, survives saving the page, is not shared with a copy, and leaves no file behind", async () => {
    signIn(a);
    const { eventId } = await buildEvent(a);
    expect(await uploadCoverAction(eventId, photo())).toMatchObject({ saved: true });
    const first = await coverOf(eventId);
    expect(first).toContain(`cover-${eventId}`);

    // Saving the wording cannot clear the photo, or point the page at another file.
    const page = new FormData();
    for (const [key, value] of Object.entries({ ...DEFAULT_PAGE, cover: "x/y.png", showChoices: "on" }))
      page.set(key, String(value));
    expect(await updatePageAction(eventId, {}, page)).toMatchObject({ saved: true });
    expect(await coverOf(eventId)).toBe(first);

    await expect(duplicateEventAction(eventId, false)).rejects.toThrow(/REDIRECT/);
    const copy = await state.db.withTenant(a, (tx) =>
      tx.event.findFirstOrThrow({ where: { name: { endsWith: "(copy)" } } }),
    );
    expect(parsePage(copy.page).cover).toBe("");

    signIn(b);
    expect((await uploadCoverAction(eventId, photo())).error).toMatch(/no longer exists/);
    expect((await removeCoverAction(eventId)).error).toMatch(/no longer exists/);
    expect(files.size).toBe(1);

    signIn(a);
    expect(await removeCoverAction(eventId)).toMatchObject({ saved: true });
    expect(await coverOf(eventId)).toBe("");
    expect(files.size).toBe(0);
  });
});
