import { describe, expect, it } from "vitest";

import type { OptionView } from "../types/core";
import { openingNotes, questionStatus } from "./readiness";

const option = (id: string, patch: Partial<OptionView> = {}): OptionView => ({
  id,
  number: 1,
  name: id,
  subtitle: "",
  description: "",
  imagePath: null,
  withdrawn: false,
  ...patch,
});

describe("question status", () => {
  it("counts standing choices, the shortfall and missing photos", () => {
    const options = [option("a", { imagePath: "x.png" }), option("b", { withdrawn: true })];
    expect(questionStatus({ method: "ranked", minChoices: 1, options }, "cards")).toEqual({
      choices: 1,
      short: 1,
      withoutPhoto: 0,
    });
    expect(questionStatus({ method: "single", minChoices: 1, options: [option("a")] }, "cards").withoutPhoto).toBe(1);
  });

  it("does not ask for photos in a list or on a motion", () => {
    const options = [option("Yes"), option("No")];
    expect(questionStatus({ method: "yes_no", minChoices: 1, options }, "cards").withoutPhoto).toBe(0);
    expect(questionStatus({ method: "single", minChoices: 1, options }, "list").withoutPhoto).toBe(0);
  });
});

describe("opening notes", () => {
  const base = {
    access: "list" as const,
    allowedDomains: [],
    voterCount: 12,
    voterLimit: null,
    closesAt: new Date("2027-01-01"),
    quorum: null,
  };

  it("says who can vote and warns of what to check", () => {
    expect(openingNotes(base)).toEqual([{ tone: "info", text: "12 people on the voter list can vote." }]);
    expect(openingNotes({ ...base, access: "account", closesAt: null }).map((n) => n.tone)).toEqual([
      "warning",
      "warning",
    ]);
    expect(openingNotes({ ...base, voterCount: 3, quorum: 5 }).filter((n) => n.tone === "warning")).toHaveLength(2);
  });
});
