import { describe, expect, it } from "vitest";

import { clampFontSize, DEFAULT_PREFS, parsePrefs } from "./a11y-prefs";

describe("parsePrefs", () => {
  it("reads good values", () => {
    expect(
      parsePrefs(
        JSON.stringify({
          fontSize: 20,
          font: "atkinson",
          highContrast: true,
          reduceMotion: true,
          largeControls: true,
        }),
      ),
    ).toEqual({
      fontSize: 20,
      font: "atkinson",
      highContrast: true,
      reduceMotion: true,
      largeControls: true,
    });
  });
  it("keeps the old four text sizes working", () => {
    expect(parsePrefs(JSON.stringify({ textSize: "larger" })).fontSize).toBe(21);
  });
  it("falls back on anything damaged", () => {
    expect(parsePrefs(null)).toEqual(DEFAULT_PREFS);
    expect(parsePrefs("not json")).toEqual(DEFAULT_PREFS);
    expect(parsePrefs(JSON.stringify({ font: "comic", preset: "ink", highContrast: "yes" }))).toEqual(DEFAULT_PREFS);
  });
});

describe("clampFontSize", () => {
  it("keeps the size readable and sane", () => {
    expect(clampFontSize(5)).toBe(14);
    expect(clampFontSize(99)).toBe(24);
    expect(clampFontSize(17.6)).toBe(18);
    expect(clampFontSize(Number.NaN)).toBe(16);
  });
});
