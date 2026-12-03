import { describe, expect, it } from "vitest";

import { checks, firstProblem } from "./form-checks";

describe("form checks", () => {
  it("requires a value", () => {
    expect(checks.required("Enter your name.")("  ")).toBe("Enter your name.");
    expect(checks.required("Enter your name.")("Maria")).toBeUndefined();
  });

  it("checks the shape of an email", () => {
    expect(checks.email()("maria@")).toBe("Enter a valid email address.");
    expect(checks.email()("maria@example.com")).toBeUndefined();
  });

  it("checks a minimum length", () => {
    expect(checks.minLength(10)("short")).toBe("Use at least 10 characters.");
    expect(checks.minLength(10)("long enough!")).toBeUndefined();
  });

  it("checks a code of digits", () => {
    expect(checks.digits(6)("12345")).toBe("Enter the 6-digit code.");
    expect(checks.digits(6)("123456")).toBeUndefined();
  });

  it("checks an amount", () => {
    expect(checks.amount()("0")).toBeDefined();
    expect(checks.amount()("12.5")).toBeUndefined();
  });

  it("reports the first problem only", () => {
    expect(firstProblem("", [checks.required("Required."), checks.email()])).toBe("Required.");
    expect(firstProblem("a@b.co", [checks.required("Required."), checks.email()])).toBeUndefined();
  });
});
