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

import { updateSiteAction } from "./site";

let a: TestTenant;
let b: TestTenant;

beforeAll(async () => {
  state.db = await startTestDatabase();
  ({ a, b } = await twoTenants());
}, 90_000);
afterAll(() => state.db?.stop());

describe("website action", () => {
  it("saves a valid website and refuses a script link", async () => {
    who.access = a;
    const data = new FormData();
    data.set("theme", "brick");
    data.set("website", "javascript:alert(1)");
    expect((await updateSiteAction({}, data)).fieldErrors?.website).toBeTruthy();
    data.set("website", "example.com");
    expect(await updateSiteAction({}, data)).toMatchObject({ saved: true });
    data.set("faq", JSON.stringify([{ q: "Who can vote?", a: "" }]));
    expect((await updateSiteAction({}, data)).fieldErrors?.faq).toBeTruthy();
    data.set("faq", JSON.stringify([{ q: "Who can vote?", a: "Members." }]));
    data.set("section.about", "off");
    data.set("buttonShape", "pill");
    expect(await updateSiteAction({}, data)).toMatchObject({ saved: true });
    const mine = await state.db.withTenant(a, (tx) => tx.organization.findFirst({ where: { id: a.organizationId } }));
    expect(mine!.site).toMatchObject({
      faq: [{ q: "Who can vote?", a: "Members." }],
      buttonShape: "pill",
      sections: { about: false, contact: true },
    });
    const other = await state.db.withTenant(b, (tx) => tx.organization.findFirst({ where: { id: b.organizationId } }));
    expect(other!.site).toEqual({});
  });
});
