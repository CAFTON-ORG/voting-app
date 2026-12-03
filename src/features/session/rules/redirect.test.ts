import { describe, expect, it } from "vitest";

import { safeRedirectPath } from "./redirect";

describe("safeRedirectPath", () => {
  it("keeps same-site paths, including query strings", () => {
    expect(safeRedirectPath("/events?state=open")).toBe("/events?state=open");
  });

  it("falls back for anything that could leave the site", () => {
    for (const bad of [
      "https://evil.com",
      "//evil.com",
      "/\\evil.com",
      "javascript:alert(1)",
      "/ok\r\nSet-Cookie: x=1",
      "/\t/evil.com",
      "/\t\\evil.com",
      "/\0//evil.com",
      undefined,
      42,
    ])
      expect(safeRedirectPath(bad), String(bad)).toBe("/dashboard");
  });

  it("uses the given fallback", () => {
    expect(safeRedirectPath(undefined, "/onboarding")).toBe("/onboarding");
  });
});
