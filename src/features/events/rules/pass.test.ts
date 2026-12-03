import { describe, expect, it } from "vitest";

import { decideMotion, meetsThreshold, quorumOf } from "./pass";

describe("pass thresholds", () => {
  it("needs strictly more for a simple majority", () => {
    expect(meetsThreshold("majority", 5, 4)).toBe(true);
    expect(meetsThreshold("majority", 5, 5)).toBe(false);
  });

  it("accepts exactly two thirds and three quarters", () => {
    expect(meetsThreshold("two_thirds", 2, 1)).toBe(true);
    expect(meetsThreshold("two_thirds", 65, 35)).toBe(false);
    expect(meetsThreshold("three_quarters", 3, 1)).toBe(true);
    expect(meetsThreshold("three_quarters", 74, 26)).toBe(false);
  });

  it("passes nothing when nobody voted yes or no", () => {
    expect(meetsThreshold("majority", 0, 0)).toBe(false);
  });

  it("puts a missed quorum ahead of the count", () => {
    expect(quorumOf(null, 3)).toBeNull();
    expect(quorumOf(10, 10)).toMatchObject({ met: true });
    expect(decideMotion("majority", "Yes", 9, 0, quorumOf(10, 9)).outcome).toBe("no_quorum");
    expect(decideMotion("majority", "Yes", 9, 1, quorumOf(10, 10)).outcome).toBe("carried");
    expect(decideMotion("two_thirds", "Yes", 1, 1, null).outcome).toBe("not_carried");
  });
});
