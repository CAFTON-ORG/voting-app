import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The layout of a monolith slice (ADR 0008). It applies to every slice that has `repository/`,
 * `services/` or `actions/`; API-backed slices (components, hooks, services calling `apiClient`)
 * are left alone, and `_template*` are skeletons.
 */
const root = __dirname;
const MONOLITH_LAYERS = ["actions", "repository", "services", "types", "schemas", "rules"];
const EXTRAS = ["components"];
const isTest = (name: string) => /\.test\.tsx?$/.test(name);

const slices = fs
  .readdirSync(root, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !entry.name.startsWith("_"))
  .map((entry) => entry.name)
  .filter((name) => {
    const inner = fs.readdirSync(path.join(root, name));
    return inner.includes("repository") || inner.includes("actions");
  });

describe.each(slices)("monolith slice layout: %s", (slice) => {
  const names = fs.readdirSync(path.join(root, slice));

  it("keeps every layer in a folder and holds nothing else at its root", () => {
    const allowed = new Set([...MONOLITH_LAYERS, ...EXTRAS]);
    expect(names.filter((name) => !allowed.has(name) && !isTest(name))).toEqual([]);
  });

  it("marks repository and services as server-only and actions as server actions", () => {
    const filesIn = (folder: string) => {
      const dir = path.join(root, slice, folder);
      return fs.existsSync(dir) ? fs.readdirSync(dir).filter((file) => /\.tsx?$/.test(file) && !isTest(file)) : [];
    };
    for (const folder of ["repository", "services"])
      for (const file of filesIn(folder))
        expect(fs.readFileSync(path.join(root, slice, folder, file), "utf8")).toContain('"server-only"');
    for (const file of filesIn("actions"))
      expect(fs.readFileSync(path.join(root, slice, "actions", file), "utf8")).toContain('"use server"');
  });

  it("has a test beside its actions", () => {
    const dir = path.join(root, slice, "actions");
    // A slice that only reads (reports, notifications) has no actions to test.
    if (!fs.existsSync(dir)) return;
    expect(fs.readdirSync(dir).some(isTest), `${slice}/actions needs a *.test.ts`).toBe(true);
  });
});
