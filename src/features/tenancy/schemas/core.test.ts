import { describe, expect, it } from "vitest";

import { createOrganizationSchema } from "./core";

describe("createOrganizationSchema", () => {
  it("makes the address from the name when none is typed", () => {
    expect(createOrganizationSchema.parse({ name: "Student Council" })).toMatchObject({
      name: "Student Council",
      slug: "student-council",
      theme: null,
    });
  });

  it("keeps a known color and ignores any other", () => {
    expect(createOrganizationSchema.parse({ name: "Club", theme: "brick" }).theme).toBe("brick");
    expect(createOrganizationSchema.parse({ name: "Club", theme: "hotpink" }).theme).toBeNull();
  });

  it("refuses an unusable name or address", () => {
    expect(createOrganizationSchema.safeParse({ name: "A" }).success).toBe(false);
    expect(createOrganizationSchema.safeParse({ name: "Club", slug: "x" }).success).toBe(false);
  });
});
