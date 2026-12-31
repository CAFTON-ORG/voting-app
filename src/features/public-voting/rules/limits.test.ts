import { describe, expect, it } from "vitest";

import { rateLimit } from "@/server/rate-limit";

import { ADDRESS_LIMITS } from "./limits";

describe("address limits", () => {
  it("lets 5,000 voters with codes vote from one address within ten minutes", async () => {
    const steps = 5_000 * 2;
    let refused = 0;
    for (let i = 0; i < steps; i++)
      if (!(await rateLimit("test-campus", ADDRESS_LIMITS.codeSteps, 0)).allowed) refused += 1;
    expect(refused).toBe(0);
  });

  it("allows far fewer codes that are not on the list", () => {
    expect(ADDRESS_LIMITS.wrongCodes.limit).toBeLessThan(ADDRESS_LIMITS.codeSteps.limit / 10);
  });
});
