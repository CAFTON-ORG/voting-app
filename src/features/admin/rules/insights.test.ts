import { describe, expect, it } from "vitest";

import { funnelSteps, percentChange, periodTotals, runningTotal, share } from "./insights";

const day = (n: number, organizations: number, users = 0, ballots = 0) => ({
  day: `2026-12-0${n}`,
  organizations,
  users,
  ballots,
});

describe("admin insights", () => {
  it("compares a period with the one before, and calls a figure from nothing new", () => {
    expect(percentChange(15, 10)).toBe(50);
    expect(percentChange(5, 10)).toBe(-50);
    expect(percentChange(0, 0)).toBe(0);
    expect(percentChange(3, 0)).toBeNull();
    expect(share(1, 3)).toBe(33);
    expect(share(1, 0)).toBe(0);
  });

  it("sums the last days and the days before them", () => {
    const rows = [day(1, 1), day(2, 2), day(3, 3), day(4, 4)];
    expect(periodTotals(rows, "organizations", 2)).toEqual({ now: 7, before: 3 });
  });

  it("works the running total back from today's", () => {
    const rows = [day(1, 1), day(2, 0), day(3, 2)];
    expect(runningTotal(rows, "organizations", 10, 3)).toEqual([8, 8, 10]);
  });

  it("gives each funnel step its share of the first and the one before", () => {
    expect(
      funnelSteps([
        { label: "a", value: 200 },
        { label: "b", value: 100 },
        { label: "c", value: 25 },
      ]),
    ).toEqual([
      { label: "a", value: 200, ofFirst: 100, fromPrevious: null, dropped: null },
      { label: "b", value: 100, ofFirst: 50, fromPrevious: 50, dropped: 100 },
      { label: "c", value: 25, ofFirst: 13, fromPrevious: 25, dropped: 75 },
    ]);
  });
});
