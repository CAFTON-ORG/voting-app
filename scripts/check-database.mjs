// Runs before `pnpm db:deploy`. Refuses to touch a database that is not this app's own: above all the database of the
// earlier single-school voting app, whose live data (events, candidates, ballots, admins) must never be changed by
// these migrations. It only reads; it never writes.
//
//   node scripts/check-database.mjs                check DIRECT_URL (or DATABASE_URL)
//   node scripts/check-database.mjs --allow-empty  the same, but no database set is fine (`pnpm dev`)
import dotenv from "dotenv";
import { createRequire } from "node:module";

import { migrationFolders } from "./pglite-setup.mjs";

const require = createRequire(import.meta.url);
const { Client } = require("pg");

// The same files Next.js reads, .env.local first, so the check sees the database the app will use.
dotenv.config({ path: [".env.local", ".env"], quiet: true });

const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!url && process.argv.includes("--allow-empty")) process.exit(0);
if (!url) {
  console.error("No DIRECT_URL or DATABASE_URL is set, so there is nothing to check or migrate.");
  process.exit(1);
}

/** Tables and types only the earlier app has. Any one of them means "this is the old production database". */
const OLD_APP = {
  tables: [
    "candidates",
    "candidate_categories",
    "admin_users",
    "admin_invitations",
    "voter_participations",
    "voting_access_codes",
    "audit_logs",
  ],
  types: ["event_state", "eligibility_mode", "admin_role", "access_code_status"],
};

const stop = (lines) => {
  console.error(["", "STOPPED: nothing was changed.", ...lines, ""].join("\n"));
  process.exit(1);
};

const client = new Client({ connectionString: url });
await client.connect();
try {
  await client.query("SET default_transaction_read_only = on");
  const tables = (
    await client.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name = ANY($1)",
      [OLD_APP.tables],
    )
  ).rows.map((row) => row.table_name);
  const types = (
    await client.query(
      "SELECT t.typname FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace WHERE n.nspname = 'public' AND t.typname = ANY($1)",
      [OLD_APP.types],
    )
  ).rows.map((row) => row.typname);
  if (tables.length > 0 || types.length > 0)
    stop([
      "This database belongs to the earlier single-school voting app (it has: " +
        [...tables, ...types].join(", ") +
        ").",
      "Its data must not be touched. Create a NEW Supabase project for this app and point DIRECT_URL and DATABASE_URL at it.",
    ]);

  const history = await client.query("SELECT to_regclass('public._prisma_migrations') IS NOT NULL AS present");
  if (history.rows[0].present) {
    const ours = new Set(migrationFolders());
    const applied = (await client.query("SELECT migration_name FROM _prisma_migrations")).rows.map(
      (r) => r.migration_name,
    );
    const foreign = applied.filter((name) => !ours.has(name));
    if (foreign.length > 0)
      stop([
        `This database has migrations that are not this app's (${foreign.slice(0, 3).join(", ")}${foreign.length > 3 ? ", …" : ""}).`,
        "It is another project's database. Point DIRECT_URL and DATABASE_URL at this app's own database.",
      ]);
  } else {
    const other = await client.query(
      "SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'",
    );
    if (other.rows[0].n > 0)
      stop([
        `This database already has ${other.rows[0].n} table(s) but no record of this app's migrations.`,
        "Use an empty database for the first deploy.",
      ]);
  }
  console.log("Database check passed: this is this app's own database (or an empty one).");
} finally {
  await client.end();
}
