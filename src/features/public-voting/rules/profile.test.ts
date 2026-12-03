import { describe, expect, it } from "vitest";

import { hasProfile } from "./profile";

describe("hasProfile", () => {
  it("is true when there is a description or a photo", () => {
    expect(hasProfile({ description: "Runs the robotics club.", imagePath: null })).toBe(true);
    expect(hasProfile({ description: "", imagePath: "choices/a.jpg" })).toBe(true);
  });

  it("is false when the card already shows everything", () => {
    expect(hasProfile({ description: "", imagePath: null })).toBe(false);
  });
});
