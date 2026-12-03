import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { state, twoTenants } from "../../../../test/mock-tenant";
import { startTestDatabase, type TestTenant } from "../../../../test/test-database";

vi.mock("@/server/tenant", async () => (await import("../../../../test/mock-tenant")).tenantMock);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));

import { getPublicSite, getSiteSettings } from "./site";
import { buildEvent, open } from "../../../../test/voting-fixture";

let a: TestTenant;
let b: TestTenant;

beforeAll(async () => {
  state.db = await startTestDatabase();
  ({ a, b } = await twoTenants());
}, 90_000);
afterAll(() => state.db?.stop());

describe("organization website", () => {
  it("shows an organization its own settings, and the public only events that are not drafts", async () => {
    const draft = await buildEvent(a, "Hidden draft");
    const live = await buildEvent(a, "Open vote");
    await open(a, live.eventId);
    await state.db.withTenant(a, (tx) =>
      tx.organization.update({ where: { id: a.organizationId }, data: { site: { headline: "Hello" } } }),
    );
    expect((await getSiteSettings(a)).headline).toBe("Hello");
    expect((await getSiteSettings(b)).headline).toBe("");
    const site = await getPublicSite(a.slug);
    expect(site!.events.map((e) => e.slug)).toEqual([live.slug]);
    expect(site!.events.map((e) => e.slug)).not.toContain(draft.slug);
    expect((await getPublicSite(b.slug))!.events).toEqual([]);
    expect(await getPublicSite("no-such-organization")).toBeNull();
  });
});
