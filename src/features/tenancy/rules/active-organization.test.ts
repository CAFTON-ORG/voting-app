import { describe, expect, it } from "vitest";

import { chooseOrganization } from "./active-organization";

const a = { id: "a" };
const b = { id: "b" };

describe("chooseOrganization", () => {
  it("uses the remembered organization when the user is still a member", () => {
    expect(chooseOrganization([a, b], "b")).toBe(b);
  });

  it("ignores a remembered organization the user does not belong to", () => {
    expect(chooseOrganization([a, b], "someone-elses")).toBeNull();
    expect(chooseOrganization([a], "someone-elses")).toBe(a);
  });

  it("picks the only organization when there is no preference", () => {
    expect(chooseOrganization([a], undefined)).toBe(a);
  });

  it("asks the user to choose when there are several and no preference, or none at all", () => {
    expect(chooseOrganization([a, b], undefined)).toBeNull();
    expect(chooseOrganization([], "a")).toBeNull();
  });
});
