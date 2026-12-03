import { describe, expect, it } from "vitest";

import { nominable, nominationStanding } from "./nomination";

const now = new Date("2027-01-01T00:00:00Z");
const draft = { state: "draft", access: "account", nominationsOpen: true, nominationsCloseAt: null } as const;

describe("nominationStanding", () => {
  it("is open only for a draft that switched it on and has not passed its closing time", () => {
    expect(nominationStanding(draft, now)).toBe("open");
    expect(nominationStanding({ ...draft, nominationsCloseAt: new Date(now.getTime() + 1) }, now)).toBe("open");
    expect(nominationStanding({ ...draft, nominationsCloseAt: now }, now)).toBe("ended");
    expect(nominationStanding({ ...draft, nominationsOpen: false }, now)).toBe("off");
  });

  it("is over once the event leaves draft, and unavailable for access codes", () => {
    for (const state of ["scheduled", "open", "closed", "finalized"] as const)
      expect(nominationStanding({ ...draft, state }, now), state).toBe("past");
    expect(nominationStanding({ ...draft, access: "code" }, now)).toBe("unavailable");
  });
});

describe("nominable", () => {
  it("leaves out Yes or No questions", () => {
    expect(nominable([{ method: "single" }, { method: "yes_no" }, { method: "ranked" }])).toHaveLength(2);
  });
});
