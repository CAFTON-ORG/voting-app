import { describe, expect, it } from "vitest";

import { isGoogleAccount } from "./provider";

describe("isGoogleAccount", () => {
  it("accepts a Google sign-in", () => {
    expect(isGoogleAccount({ provider: "google", providers: ["google"] }, [{ method: "oauth" }])).toBe(true);
  });

  it("refuses email accounts, password sessions and missing claims", () => {
    expect(isGoogleAccount({ provider: "email", providers: ["email"] })).toBe(false);
    expect(isGoogleAccount({ providers: ["email", "google"] }, [{ method: "password" }])).toBe(false);
    expect(isGoogleAccount(undefined)).toBe(false);
  });
});
