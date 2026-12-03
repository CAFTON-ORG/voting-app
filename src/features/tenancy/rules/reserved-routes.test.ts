import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { RESERVED } from "./slug";

/** Every top-level address the app answers, found from its folders: (groups) are looked through, [params] skipped. */
function topLevelRoutes(dir: string): string[] {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
      if (entry.name.startsWith("(")) return topLevelRoutes(path.join(dir, entry.name));
      if (entry.name.startsWith("[") || entry.name.startsWith("_")) return [];
      return [entry.name];
    });
}

describe("organization addresses", () => {
  it("can never take an address the app itself uses", () => {
    const routes = topLevelRoutes(path.join(__dirname, "..", "..", "..", "app"));
    expect(routes.length).toBeGreaterThan(10);
    expect(routes.filter((route) => !RESERVED.has(route))).toEqual([]);
  });
});
