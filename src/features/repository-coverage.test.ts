import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * Release gate (docs/planning/08-mvp-scope.md): every exported repository function must be named
 * in that feature's `*.isolation.test.ts`, where it is checked with two tenants. Adding a
 * repository function without an isolation check fails here.
 */
const FEATURES = join(process.cwd(), "src", "features");

/** Template demo slices that do not use the tenant database. Delete with the examples (AGENTS.md). */
const NOT_TENANT_DATA = new Set(["notes"]);

function repositoryFiles(feature: string) {
  const dir = join(FEATURES, feature, "repository");
  try {
    return readdirSync(dir).filter(
      (f) => f.endsWith(".ts") && !f.endsWith(".test.ts") && statSync(join(dir, f)).isFile(),
    );
  } catch {
    return [];
  }
}

const exportedFunctions = (source: string) =>
  [...source.matchAll(/export\s+(?:async\s+)?function\s+(\w+)/g)].map((m) => m[1]);

describe("repository isolation coverage", () => {
  const features = readdirSync(FEATURES).filter((f) => statSync(join(FEATURES, f)).isDirectory());

  for (const feature of features) {
    const files = repositoryFiles(feature);
    if (files.length === 0 || NOT_TENANT_DATA.has(feature)) continue;

    it(`${feature}: every repository function has an isolation test`, () => {
      const dir = join(FEATURES, feature, "repository");
      const tests = readdirSync(dir)
        .filter((f) => f.endsWith(".isolation.test.ts"))
        .map((f) => readFileSync(join(dir, f), "utf8"))
        .join("\n");
      expect(tests, `${feature} has no *.isolation.test.ts`).not.toBe("");

      const missing = files.flatMap((file) =>
        exportedFunctions(readFileSync(join(dir, file), "utf8"))
          .filter((name) => !new RegExp(`\\b${name}\\b`).test(tests))
          .map((name) => `${file}: ${name}`),
      );
      expect(missing, `Add two-tenant tests for: ${missing.join(", ")}`).toEqual([]);
    });
  }
});
