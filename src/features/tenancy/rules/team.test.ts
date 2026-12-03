import { describe, expect, it } from "vitest";

import { checkMemberChange } from "./team";

describe("checkMemberChange", () => {
  it("lets an owner change someone else", () => {
    expect(checkMemberChange({ actor: "owner", target: "officer", newRole: "manager", ownerCount: 1 }).ok).toBe(true);
  });

  it("stops anyone changing their own role, even an owner with another owner present", () => {
    const result = checkMemberChange({
      actor: "owner",
      target: "owner",
      newRole: "officer",
      ownerCount: 2,
      self: true,
    });
    expect(result).toEqual({ ok: false, error: "You cannot change your own role. Ask another owner to do it." });
  });

  it("stops anyone removing themselves", () => {
    const result = checkMemberChange({ actor: "manager", target: "manager", newRole: null, ownerCount: 1, self: true });
    expect(result.ok).toBe(false);
  });

  it("keeps at least one owner", () => {
    expect(checkMemberChange({ actor: "owner", target: "owner", newRole: "officer", ownerCount: 1 }).ok).toBe(false);
    expect(checkMemberChange({ actor: "owner", target: "owner", newRole: "officer", ownerCount: 2 }).ok).toBe(true);
  });

  it("keeps a manager below their own level", () => {
    expect(checkMemberChange({ actor: "manager", target: "owner", newRole: "officer", ownerCount: 2 }).ok).toBe(false);
    expect(checkMemberChange({ actor: "manager", target: "officer", newRole: "manager", ownerCount: 1 }).ok).toBe(
      false,
    );
    expect(checkMemberChange({ actor: "manager", target: "officer", newRole: "auditor", ownerCount: 1 }).ok).toBe(true);
  });

  it("gives staff and viewers no power over the team", () => {
    expect(checkMemberChange({ actor: "officer", target: "auditor", newRole: null, ownerCount: 1 }).ok).toBe(false);
  });
});
