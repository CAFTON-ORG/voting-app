// A full rehearsal of taking over the first voting app's database, on a local in-memory copy. Nothing hosted is touched.
//
//   node scripts/legacy/rehearse.mjs <export.json> [<tally-snapshot.json>] [--keep <folder>]
//
// --keep saves the result to a data folder and adds the local "Dev Preview" user as an owner, so the imported
// organization can be looked at in the app: LOCAL_DB_DIR=<folder> LOCAL_DB_PORT=5545 pnpm dev:local --port=3112
//
// <export.json> is a read-only export of the old rows (it holds personal data: keep it out of the repo). The old schema
// is rebuilt from the first app's own migrations on the `main` branch, with small stand-ins for Supabase's auth and
// storage. Then: move to legacy, this app's migrations, the import, and checks of the result against the export (and
// against a tally snapshot taken from the live database, when given).
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

import { migrationFolders, migrationSql } from "../pglite-setup.mjs";
import { applyPhotoPaths, importLegacy, importSummary, moveToLegacy, photoPlan } from "./steps.mjs";

const args = process.argv.slice(2);
const keepAt = args.includes("--keep") ? args[args.indexOf("--keep") + 1] : null;
const [exportPath, snapshotPath] = args.filter((arg, i) => arg !== "--keep" && args[i - 1] !== "--keep");
if (!exportPath) {
  console.error("Usage: node scripts/legacy/rehearse.mjs <export.json> [<tally-snapshot.json>]");
  process.exit(1);
}
const data = JSON.parse(readFileSync(exportPath, "utf8"));
const git = (...args) => execFileSync("git", args, { encoding: "utf8" });

// The old migrations use pgcrypto, as Supabase provides it.
const db = keepAt ? new PGlite(keepAt, { extensions: { pgcrypto } }) : new PGlite({ extensions: { pgcrypto } });
await db.waitReady;
await db.exec("SET TIME ZONE 'UTC'");

// Supabase's own pieces the old migrations expect.
await db.exec(`
  DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
  END $$;
  CREATE SCHEMA auth;
  CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, raw_user_meta_data jsonb);
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $f$ SELECT NULL::uuid $f$;
  CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $f$ SELECT '{}'::jsonb $f$;
  CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $f$ SELECT NULL::text $f$;
  CREATE SCHEMA storage;
  CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  CREATE TABLE storage.objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text, name text, owner uuid);
  CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $f$ SELECT string_to_array(name, '/') $f$;
`);

// The old app's schema, from its own migrations.
const oldMigrations = git("ls-tree", "--name-only", "main", "prisma/migrations/")
  .split("\n")
  .filter((p) => /\/\d{14}_/.test(p))
  .map((p) => p.trim());
for (const folder of oldMigrations) {
  const text = git("show", `main:${folder}/migration.sql`);
  try {
    await db.exec(text);
  } catch (error) {
    throw new Error(`Old migration ${folder} failed here: ${error.message}`);
  }
}
await db.exec(
  `CREATE TABLE public._prisma_migrations (id text PRIMARY KEY, migration_name text NOT NULL, finished_at timestamptz, started_at timestamptz DEFAULT now())`,
);
for (const folder of oldMigrations) {
  const name = folder.split("/").pop();
  await db.query("INSERT INTO public._prisma_migrations (id, migration_name, finished_at) VALUES ($1, $1, now())", [
    name,
  ]);
}
console.log(`Old schema rebuilt from ${oldMigrations.length} migrations.`);

// The old rows, as exported.
await db.query("INSERT INTO auth.users SELECT * FROM json_populate_recordset(NULL::auth.users, $1)", [
  JSON.stringify(data.auth_users),
]);
const ORDER = [
  "admin_users",
  "admin_invitations",
  "events",
  "candidate_categories",
  "candidates",
  "voter_participations",
  "ballots",
  "ballot_selections",
  "voting_access_codes",
  "audit_logs",
];
for (const table of ORDER) {
  const rows = data.tables[table];
  if (rows.length === 0) continue;
  await db.query(`INSERT INTO public."${table}" SELECT * FROM json_populate_recordset(NULL::public."${table}", $1)`, [
    JSON.stringify(rows),
  ]);
}
const countsBefore = {};
for (const table of ORDER)
  countsBefore[table] = (await db.query(`SELECT count(*)::int n FROM public."${table}"`)).rows[0].n;
console.log("Old rows loaded:", JSON.stringify(countsBefore));

// The takeover, step by step, each in its own transaction as run.mjs does.
const inTransaction = async (fn) => {
  await db.exec("BEGIN");
  try {
    await fn();
    await db.exec("COMMIT");
  } catch (error) {
    await db.exec("ROLLBACK");
    throw error;
  }
};
await inTransaction(() => moveToLegacy(db));
console.log("Moved to legacy.");

// What the deploy guard sees now (it reads `public` only).
const leftInPublic = (
  await db.query(
    "SELECT count(*)::int n FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'",
  )
).rows[0].n;
if (leftInPublic !== 0) throw new Error(`public still has ${leftInPublic} table(s) after the move`);

for (const folder of migrationFolders()) await db.exec(migrationSql(folder));
console.log(`This app's ${migrationFolders().length} migrations applied.`);

// A dry run first, as run.mjs does without --commit: it must leave nothing behind.
await db.exec("BEGIN");
await importLegacy(db);
await db.exec("ROLLBACK");
if ((await db.query("SELECT count(*)::int n FROM organizations")).rows[0].n !== 0)
  throw new Error("The dry run left rows behind");
console.log("Dry run rolled back cleanly.");

let summary;
await inTransaction(async () => {
  await importLegacy(db);
  summary = await importSummary(db);
});
console.log(`Imported: ${summary.org.name} (/${summary.org.slug}, ${summary.org.plan})`);
for (const e of summary.events) console.log(`  ${e.name}: ${e.state}, ${e.ballots} ballots, ${e.voters} voters`);
for (const m of summary.members) console.log(`  Members: ${m.n} ${m.role}${m.removed ? " (removed)" : ""}`);

// Running it again must stop without changing anything.
try {
  await inTransaction(() => importLegacy(db));
  throw new Error("A second import was not refused");
} catch (error) {
  if (!/already exists/.test(error.message)) throw error;
  console.log("A second run is refused, as it should be.");
}

// The old rows are untouched.
for (const table of ORDER) {
  const n = (await db.query(`SELECT count(*)::int n FROM legacy."${table}"`)).rows[0].n;
  if (n !== countsBefore[table]) throw new Error(`legacy.${table} changed: ${countsBefore[table]} -> ${n}`);
}
console.log("Every legacy table still has all its rows.");

// The counts against the live snapshot, candidate by candidate (same event, question, number and name).
if (snapshotPath) {
  const snapshot = JSON.parse(readFileSync(snapshotPath, "utf8"));
  let compared = 0;
  for (const row of snapshot.rows.filter((r) => r.slug !== "test")) {
    const found = summary.tallies.find((t) => t.slug === row.slug && t.contest === row.category && t.no === row.no);
    if (!found || found.name !== row.name || found.votes !== row.votes)
      throw new Error(
        `Mismatch for ${row.slug} / ${row.category} / No. ${row.no}: ${JSON.stringify(found)} vs ${row.votes}`,
      );
    compared++;
  }
  console.log(`All ${compared} candidates match the live snapshot (number, name and votes).`);
}

// Photos: the plan, and saving the new paths (the copy itself is Supabase Storage's, which is not here).
const projectUrl = new URL(data.tables.candidates.find((c) => c.photo_url).photo_url).origin;
let photos;
await inTransaction(async () => {
  photos = await photoPlan(db, projectUrl);
  await applyPhotoPaths(db, photos.organizationId, photos.plan);
});
const PATH = /^[0-9a-f-]{36}\/[a-z0-9-]{1,120}\.(png|jpg|webp)$/;
const bad = photos.plan.filter((p) => !PATH.test(p.dest));
if (photos.skipped.length > 0 || bad.length > 0)
  throw new Error(`Photo paths: ${photos.skipped.length} skipped, ${bad.length} malformed`);
await db.exec("BEGIN");
const again = await photoPlan(db, projectUrl);
const saved = (
  await db.query(
    "SELECT (SELECT count(*)::int FROM options WHERE image_path IS NOT NULL) AS options, (SELECT count(*)::int FROM events WHERE page ->> 'cover' <> '') AS covers",
  )
).rows[0];
await db.exec("ROLLBACK");
if (again.plan.length !== 0) throw new Error("A second photo run would copy again");
console.log(
  `Photos: ${photos.plan.length} planned and saved (${saved.covers} covers, ${saved.options} choices); a second run finds nothing to do.`,
);

// The app's own database role sees the organization's events, and nothing without an organization set.
await db.exec("BEGIN");
await db.exec("SET LOCAL ROLE voting_app");
const none = (await db.query("SELECT count(*)::int n FROM events")).rows[0].n;
await db.query("SELECT set_config('app.organization_id', $1, true)", [summary.org.id]);
const seen = (await db.query("SELECT count(*)::int n FROM events")).rows[0].n;
let legacyBlocked = false;
try {
  await db.query("SELECT 1 FROM legacy.events LIMIT 1");
} catch {
  legacyBlocked = true;
}
await db.exec("ROLLBACK");
if (none !== 0 || seen !== 2 || !legacyBlocked)
  throw new Error(`Access check failed: without org ${none}, with org ${seen}, legacy blocked ${legacyBlocked}`);
console.log("The app's role sees the 2 events only inside the organization, and cannot read legacy.");
console.log("REHEARSAL PASSED");

if (keepAt) {
  // So `pnpm dev:local` sees every migration as applied, and the local Dev Preview user can open the organization.
  await db.exec("CREATE TABLE IF NOT EXISTS _local_migrations (name text PRIMARY KEY)");
  for (const folder of migrationFolders())
    await db.query("INSERT INTO _local_migrations (name) VALUES ($1) ON CONFLICT DO NOTHING", [folder]);
  const devUser = "00000000-0000-4000-8000-0000000000d1";
  await db.exec("BEGIN");
  await db.query("SELECT set_config('app.user_id', $1, true), set_config('app.organization_id', $2, true)", [
    devUser,
    summary.org.id,
  ]);
  await db.query(
    "INSERT INTO users (id, email, full_name) VALUES ($1, 'dev@voting.local', 'Dev Preview') ON CONFLICT DO NOTHING",
    [devUser],
  );
  await db.query("INSERT INTO memberships (organization_id, user_id, role) VALUES ($1, $2, 'owner')", [
    summary.org.id,
    devUser,
  ]);
  await db.exec("COMMIT");
  await db.close();
  console.log(`Saved to ${keepAt} with Dev Preview as an owner.`);
}
