import { describe, expect, it } from "vitest";

import { isTimeZone, TIME_ZONES } from "./time-zones";

describe("time zones", () => {
  it("knows real zones, including either spelling", () => {
    expect(TIME_ZONES).toContain("Asia/Manila");
    for (const zone of ["UTC", "Asia/Manila", "Asia/Kolkata", "America/New_York"])
      expect(isTimeZone(zone), zone).toBe(true);
  });

  it("refuses anything else", () => {
    for (const bad of ["", "Mars/Olympus", "Asia/Manila; drop", "x".repeat(80)])
      expect(isTimeZone(bad), bad).toBe(false);
  });
});
