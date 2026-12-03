import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { state } from "../../../../test/mock-tenant";
import { createTestTenant, startTestDatabase } from "../../../../test/test-database";

vi.mock("@/server/tenant", async () => (await import("../../../../test/mock-tenant")).tenantMock);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));
const who = vi.hoisted(() => ({ access: null as unknown, user: null as unknown }));
vi.mock("@/lib/auth/dal", () => ({ requireTenant: async () => who.access, requireUser: async () => who.user }));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("@/server/mailer", () => ({ sendMail: async () => ({ status: "skipped", reason: "off" }) }));

import { inviteMemberAction, resendInvitationAction } from "./team";

beforeAll(async () => {
  state.db = await startTestDatabase();
}, 90_000);
afterAll(() => state.db?.stop());

const invite = (email: string) => {
  const data = new FormData();
  data.set("email", email);
  data.set("role", "officer");
  return inviteMemberAction({}, data);
};

describe("invitations at the plan limit", () => {
  it("lets the waiting person be invited again, and nobody new", async () => {
    // The Free plan has two places: the owner and one more.
    const club = await createTestTenant(state.db, `team-${Date.now().toString(36)}`, "free");
    who.access = { ...club, role: "owner", organization: { name: "Club", plan: "free" } };
    who.user = { id: club.userId, email: "owner@example.com", name: "Owner" };

    expect(await invite("one@example.com")).toMatchObject({ saved: true });
    expect((await invite("two@example.com")).error).toMatch(/Free plan/);

    const waiting = await state.db.withTenant(club, (tx) =>
      tx.invitation.findFirstOrThrow({ where: { revokedAt: null } }),
    );
    expect(await resendInvitationAction(waiting.id)).toMatchObject({ saved: true });
    expect(await invite("one@example.com")).toMatchObject({ saved: true });
  });
});
