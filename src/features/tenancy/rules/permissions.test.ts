import { describe, expect, it } from "vitest";

import { MEMBER_ROLES } from "../types/core";
import { can, isMemberRole, PERMISSIONS, permissionsFor } from "./permissions";

describe("permission matrix", () => {
  it("lets the owner do everything", () => {
    for (const permission of PERMISSIONS) expect(can("owner", permission)).toBe(true);
  });

  it("keeps organization settings, reopening and finalizing with the owner", () => {
    for (const role of MEMBER_ROLES.filter((r) => r !== "owner")) {
      expect(can(role, "organization:manage"), role).toBe(false);
      expect(can(role, "events:finalize"), role).toBe(false);
    }
    expect(can("manager", "members:manage")).toBe(true);
  });

  it("lets an election officer run events and voters, but not members or the website", () => {
    expect(can("officer", "events:run")).toBe(true);
    expect(can("officer", "voters:write")).toBe(true);
    expect(can("officer", "members:manage")).toBe(false);
    expect(can("officer", "site:write")).toBe(false);
    expect(can("officer", "audit:read")).toBe(false);
  });

  it("gives auditors read access only, and no voter names", () => {
    for (const permission of permissionsFor("auditor")) expect(permission.endsWith(":read")).toBe(true);
    expect(can("auditor", "voters:read")).toBe(false);
  });

  it("recognises only known roles", () => {
    expect(isMemberRole("owner")).toBe(true);
    expect(isMemberRole("admin")).toBe(false);
  });
});
