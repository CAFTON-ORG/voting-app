import { describe, expect, it } from "vitest";

import { idSchema, redirectCodeSchema } from "./input";

describe("shared input schemas", () => {
  it("reads ids and sign-in codes strictly", () => {
    expect(idSchema.safeParse("11111111-1111-4111-8111-111111111111").success).toBe(true);
    expect(idSchema.safeParse("1 OR 1=1").success).toBe(false);
    expect(redirectCodeSchema.safeParse("").success).toBe(false);
    expect(redirectCodeSchema.safeParse("a".repeat(3000)).success).toBe(false);
  });
});
