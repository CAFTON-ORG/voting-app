import { describe, expect, it } from "vitest";

import { describeAudit } from "./audit-labels";

describe("describeAudit", () => {
  it("names this app's actions in plain words, and leaves an unknown one as written", () => {
    expect(describeAudit("event.opened")).toBe("Voting opened");
    expect(describeAudit("something.new")).toBe("something.new");
  });

  it("names history imported from the first voting app, and says where it came from", () => {
    expect(describeAudit("legacy.candidate_created")).toBe("Choice added (first voting app)");
    expect(describeAudit("legacy.ballots_cast")).toBe("Ballots cast (first voting app)");
    expect(describeAudit("organization.imported")).toBe("Imported from the first voting app");
    expect(describeAudit("legacy.unheard_of")).toBe("legacy.unheard_of");
  });
});
