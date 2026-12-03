import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Tenant data is reached only through withTenant/withUser (src/server/tenant.ts), never the raw
  // client, so row level security always has a tenant to enforce (ADR 0009).
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/lib/db.ts", "src/server/tenant.ts", "src/**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/lib/db", "**/lib/db", "@/generated/prisma/client", "@/generated/prisma"],
              allowTypeImports: true,
              message: "Use withTenant/withUser from @/server/tenant. The raw database client skips tenant isolation.",
            },
          ],
        },
      ],
    },
  },
  // An organization's website lives at /<slug>, so the rule reads every same-site <a> as a page link, even a file
  // download from a route handler, which must stay a plain link. Navigation uses <Link> by convention.
  { rules: { "@next/next/no-html-link-for-pages": "off" } },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    ".next-preview/**",
    ".next-rehearsal/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "src/generated/**",
  ]),
]);

export default eslintConfig;
