// One command to try the whole app on your own computer, with nothing to install or sign up for:
//   pnpm dev:local            start a local database and the app (data is kept between runs)
//   pnpm dev:local -- --reset forget everything and start clean
//
// The database is PGlite: a real Postgres engine that runs inside Node and saves to the .local-db
// folder. The app signs you in automatically as a built-in "Dev Preview" user, because Supabase is not
// configured. This is for testing only; production uses a real Postgres and Supabase sign-in.
import { spawn } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

import { migrationFolders, migrationSql } from "./pglite-setup.mjs";

// LOCAL_DB_DIR / LOCAL_DB_PORT open another data folder side by side, such as a rehearsal copy
// (scripts/legacy/rehearse.mjs --keep), without touching .local-db.
const DATA_DIR = process.env.LOCAL_DB_DIR || join(process.cwd(), ".local-db");
const DB_PORT = Number(process.env.LOCAL_DB_PORT) || 5544;

if (process.argv.includes("--reset") && existsSync(DATA_DIR)) {
  rmSync(DATA_DIR, { recursive: true, force: true });
  console.log("Local data cleared.");
}

const db = new PGlite(DATA_DIR, {});
await db.waitReady;
await db.exec("SET TIME ZONE 'UTC'");
await db.exec("CREATE TABLE IF NOT EXISTS _local_migrations (name text PRIMARY KEY)");

// Apply only the migrations this data folder has not seen, so new ones arrive without losing data.
const applied = new Set((await db.query("SELECT name FROM _local_migrations")).rows.map((row) => row.name));
for (const folder of migrationFolders()) {
  if (applied.has(folder)) continue;
  console.log(`Applying migration ${folder}`);
  await db.exec(migrationSql(folder));
  await db.query("INSERT INTO _local_migrations (name) VALUES ($1)", [folder]);
}

const server = new PGLiteSocketServer({ db, port: DB_PORT, host: "127.0.0.1", maxConnections: 10 });
await server.start();
console.log(`Local database ready (saved in .local-db). Starting the app...\n`);

// `pnpm dev:local --webpack` for machines where Windows blocks the native compiler Turbopack needs.
// `--port=3111` when something else already uses 3000.
const port = Number(process.argv.find((arg) => arg.startsWith("--port="))?.slice(7)) || 0;
const command = process.argv.includes("--webpack") ? "pnpm exec next dev --webpack" : "pnpm exec next dev";
const app = spawn(port ? `${command} --port ${port}` : command, {
  shell: true,
  stdio: "inherit",
  env: {
    ...process.env,
    DATABASE_URL: `postgresql://postgres:postgres@127.0.0.1:${DB_PORT}/postgres`,
    DATABASE_POOL_MAX: "1",
    ...(port ? { SITE_URL: `http://localhost:${port}` } : {}),
    // Not configured on purpose: the app falls back to the built-in dev user.
    NEXT_PUBLIC_SUPABASE_URL: "",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
  },
});

let stopping = false;
async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  app.kill();
  await server.stop();
  await db.close();
  process.exit(code);
}
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
app.on("exit", (code) => stop(code ?? 0));
