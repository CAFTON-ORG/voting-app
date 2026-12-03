import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const root = join(process.cwd(), "src");
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === "generated" || name === "node_modules") return [];
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

describe("audit labels", () => {
  it("has a plain-words label for every action the app records", () => {
    const labels = readFileSync(join(root, "features/tenancy/rules/audit-labels.ts"), "utf8");
    const actions = new Set<string>();
    for (const file of walk(root).filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))) {
      const text = readFileSync(file, "utf8");
      for (const line of text.match(/action:[^\n,]*[a-z_]+\.[a-z_.]+[^\n]*/g) ?? [])
        for (const m of line.matchAll(/"([a-z_]+\.[a-z_.]+)"/g)) actions.add(m[1]!);
    }
    const missing = [...actions].filter((a) => !labels.includes(`"${a}"`));
    expect(missing).toEqual([]);
  });
});
