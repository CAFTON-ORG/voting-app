#!/usr/bin/env node
// Turn the template into your product in one command:
//
//   pnpm rebrand --name "Orbit" --description "Plan work, ship faster." --url https://orbit.app
//
// Updates src/config/site.ts (name, description, URL fallback) and package.json
// (name, description). Everything else — header, footer, metadata, manifest, OG
// image, landing copy — reads from siteConfig. Safe to re-run.
import { readFileSync, writeFileSync } from "node:fs";

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .join(" ")
    .split(/\s--/)
    .map((part) => part.replace(/^--/, "").trim())
    .filter(Boolean)
    .map((part) => {
      const [key, ...rest] = part.split(/\s+/);
      return [key, rest.join(" ").replace(/^["']|["']$/g, "")];
    }),
);

const { name, description, url } = args;
if (!name) {
  console.error('Usage: pnpm rebrand --name "Your Product" [--description "One line."] [--url https://example.com]');
  process.exit(1);
}

const slug =
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "app";

const quote = (value) => JSON.stringify(value);

// site.ts
const sitePath = "src/config/site.ts";
let site = readFileSync(sitePath, "utf8");
site = site.replace(/name: ".*?",/, `name: ${quote(name)},`);
if (description) site = site.replace(/description: ".*?",/, `description: ${quote(description)},`);
if (url) {
  if (!URL.canParse(url)) {
    console.error(`"${url}" is not a valid URL (include https://).`);
    process.exit(1);
  }
  site = site.replace(/: "http:\/\/localhost:3000",/, `: ${quote(url.replace(/\/+$/, ""))},`);
}
writeFileSync(sitePath, site);

// package.json
const pkgPath = "package.json";
const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
pkg.name = slug;
if (description) pkg.description = description;
writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");

console.log(`Rebranded to "${name}" (package: ${slug}).`);
console.log(
  "Next: run `pnpm format`, then replace src/components/shared/logo.tsx, src/app/favicon.ico, src/app/apple-icon.png and public/icon-*.png with your artwork.",
);
