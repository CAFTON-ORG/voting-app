// Builds an in-memory Postgres (PGlite) from the real migrations. Used by the integration tests
// and by `pnpm db:local`, so the schema and its row level security can be exercised without a
// hosted database. Same approach as cafton-landing.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

export const MIGRATIONS_DIR = join(process.cwd(), "prisma", "migrations");

export function migrationFolders() {
  return readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

export const migrationSql = (folder) => readFileSync(join(MIGRATIONS_DIR, folder, "migration.sql"), "utf8");

/** Applies every migration whose folder name sorts before `before` (all of them by default). */
export async function createDatabase({ before } = {}) {
  const db = new PGlite();
  // Hosted sessions run in UTC; PGlite would otherwise inherit this machine's zone.
  await db.exec("SET TIME ZONE 'UTC'");
  for (const folder of migrationFolders()) {
    if (before && folder >= before) break;
    await db.exec(migrationSql(folder));
  }
  return db;
}
