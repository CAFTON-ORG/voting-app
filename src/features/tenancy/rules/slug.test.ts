import { describe, expect, it } from "vitest";

import { isValidSlug, nextSlug, slugify } from "./slug";

describe("slugify", () => {
  it("lowercases, strips accents and joins words with hyphens", () => {
    expect(slugify("Smash Pickleball Club!")).toBe("smash-pickleball-club");
    expect(slugify("  Café   Niño  ")).toBe("cafe-nino");
  });

  it("keeps within 40 characters without a trailing hyphen", () => {
    const slug = slugify("a".repeat(39) + " bbb");
    expect(slug.length).toBeLessThanOrEqual(40);
    expect(slug.endsWith("-")).toBe(false);
  });

  it("returns an empty string when nothing usable is left", () => {
    expect(slugify("!!!")).toBe("");
  });
});

describe("isValidSlug", () => {
  it("accepts normal slugs", () => {
    expect(isValidSlug("smash-club")).toBe(true);
    expect(isValidSlug("c12")).toBe(true);
  });

  it("rejects bad shapes and reserved words", () => {
    for (const bad of ["", "a", "c1", "-club", "club-", "Club", "my_club", "a".repeat(41), "admin", "api"])
      expect(isValidSlug(bad), bad).toBe(false);
  });
});

describe("nextSlug", () => {
  it("adds and increments a numeric suffix", () => {
    expect(nextSlug("club")).toBe("club-2");
    expect(nextSlug("club-2")).toBe("club-3");
    expect(nextSlug("club-9")).toBe("club-10");
  });

  it("stays within 40 characters", () => {
    expect(nextSlug("a".repeat(40)).length).toBeLessThanOrEqual(40);
  });
});
