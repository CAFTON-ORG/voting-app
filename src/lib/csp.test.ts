import { describe, expect, it } from "vitest";
import { buildCsp, cspHeaderName, resolveCspMode } from "./csp";

describe("buildCsp", () => {
  it("allows scripts only by nonce and blocks plugins, framing and base-tag tricks", () => {
    const csp = buildCsp("abc123", { upgradeInsecure: true });

    expect(csp).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("upgrade-insecure-requests");
  });

  it("allows eval in development only", () => {
    expect(buildCsp("n", { isProduction: false })).toContain("'unsafe-eval'");
    expect(buildCsp("n")).not.toContain("'unsafe-eval'");
  });

  it("upgrades insecure requests only when asked (https), never on plain http", () => {
    expect(buildCsp("n", { upgradeInsecure: true })).toContain("upgrade-insecure-requests");
    expect(buildCsp("n")).not.toContain("upgrade-insecure-requests");
  });

  it("uses a different nonce each time it is given one", () => {
    expect(buildCsp("one")).not.toBe(buildCsp("two"));
  });
});

describe("resolveCspMode", () => {
  it("defaults to enforce in production and off elsewhere", () => {
    expect(resolveCspMode(undefined, true)).toBe("enforce");
    expect(resolveCspMode(undefined, false)).toBe("off");
  });

  it("lets the CSP setting override, and ignores junk", () => {
    expect(resolveCspMode("report-only", true)).toBe("report-only");
    expect(resolveCspMode("off", true)).toBe("off");
    expect(resolveCspMode("enforce", false)).toBe("enforce");
    expect(resolveCspMode("yes please", true)).toBe("enforce");
  });
});

describe("cspHeaderName", () => {
  it("picks the report-only header in report-only mode", () => {
    expect(cspHeaderName("enforce")).toBe("Content-Security-Policy");
    expect(cspHeaderName("report-only")).toBe("Content-Security-Policy-Report-Only");
  });
});
