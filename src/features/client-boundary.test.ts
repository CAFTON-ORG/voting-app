import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A server component may render what a `"use client"` file exports, but it cannot call it: the page fails at request
 * time, which neither the type check nor the build notices. So a plain value (a function or constant, not a component)
 * exported by a client file may only be imported by another client file; anything the server needs belongs in a module
 * without the directive, usually `rules/`.
 */
const source = path.join(__dirname, "..");

const files = (fs.readdirSync(source, { recursive: true }) as string[])
  .filter((name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) && !name.startsWith("generated"))
  .map((name) => {
    const text = fs.readFileSync(path.join(source, name), "utf8");
    const code = text.replace(/^(\s*(\/\/.*\n|\/\*[\s\S]*?\*\/))*\s*/, "");
    return { name: name.replaceAll("\\", "/"), text, client: code.startsWith('"use client"') };
  });

const VALUE = /^export (?:async )?(?:function|const|let) ([a-z]\w*|[A-Z][A-Z0-9_]+)\b/gm;
const IMPORT = /import\s*\{([^}]*)\}\s*from\s*"([^"]+)"/g;

describe("client modules", () => {
  it("lend no plain values to files without the client directive", () => {
    const broken: string[] = [];
    for (const lender of files.filter((file) => file.client)) {
      const values = [...lender.text.matchAll(VALUE)].map((match) => match[1]!);
      if (values.length === 0) continue;
      const lent = lender.name.replace(/\.tsx?$/, "");
      for (const borrower of files.filter((file) => !file.client)) {
        for (const [, names = "", from = ""] of borrower.text.matchAll(IMPORT)) {
          const target = from.startsWith("@/")
            ? from.slice(2)
            : from.startsWith(".")
              ? path.posix.join(path.posix.dirname(borrower.name), from)
              : "";
          if (target !== lent) continue;
          for (const value of values)
            if (new RegExp(`\\b${value}\\b`).test(names)) broken.push(`${borrower.name} imports ${value} from ${lent}`);
        }
      }
    }
    expect(broken).toEqual([]);
  });
});
