import { describe, expect, it } from "vitest";

import { planAllows } from "./features";
import { checkLimit, planOf } from "./plans";

describe("plans", () => {
  it("treats an unknown plan as Free", () => {
    expect(planOf("enterprise")).toBe("free");
  });

  it("counts what is being added against the limit", () => {
    expect(checkLimit("free", "votersPerEvent", 99).ok).toBe(true);
    expect(checkLimit("free", "votersPerEvent", 100).ok).toBe(false);
    expect(checkLimit("free", "votersPerEvent", 0, 101).ok).toBe(false);
    expect(checkLimit("pro", "votersPerEvent", 1_000_000).ok).toBe(true);
  });

  it("unlocks features from their plan upwards", () => {
    expect(planAllows("free", "advanced_methods")).toBe(false);
    expect(planAllows("starter", "advanced_methods")).toBe(true);
    expect(planAllows("pro", "results_export")).toBe(true);
  });
});
