// Runs one step of taking over the first voting app's database, against DIRECT_URL (from .env.local or .env).
//
//   node scripts/legacy/run.mjs move              dry run: does the move, shows the result, rolls everything back
//   node scripts/legacy/run.mjs move --commit     keeps it
//   node scripts/legacy/run.mjs import            dry run of the import, with the count check and a summary
//   node scripts/legacy/run.mjs import --commit   keeps it
//
// Each step is one transaction: it all happens or none of it does. Order: move, `pnpm db:deploy`, import.
// Read docs/legacy-takeover.md first. Take a backup before any --commit.
import { createRequire } from "node:module";

import dotenv from "dotenv";

import { importLegacy, importSummary, moveToLegacy } from "./steps.mjs";

dotenv.config({ path: [".env.local", ".env"], quiet: true });
const require = createRequire(import.meta.url);
const { Client } = require("pg");

const step = process.argv[2];
const commit = process.argv.includes("--commit");
if (step !== "move" && step !== "import") {
  console.error("Usage: node scripts/legacy/run.mjs move|import [--commit]");
  process.exit(1);
}
const url = process.env.DIRECT_URL;
if (!url) {
  console.error("DIRECT_URL is not set.");
  process.exit(1);
}
const target = new URL(url);
console.log(
  `${commit ? "RUNNING" : "DRY RUN (rolls back)"}: ${step} on database "${target.pathname.slice(1)}" at ${target.hostname}`,
);

const client = new Client({
  connectionString: url,
  ssl: url.includes("localhost") || url.includes("127.0.0.1") ? false : { rejectUnauthorized: false },
});
client.on("notice", (notice) => console.log(`  ${notice.message}`));
const db = { exec: (sql) => client.query(sql), query: (sql, params) => client.query(sql, params) };

await client.connect();
try {
  await client.query("BEGIN");
  await client.query("SET LOCAL statement_timeout = '120s'");
  if (step === "move") {
    await moveToLegacy(db);
    const moved = await client.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'legacy' ORDER BY 1",
    );
    console.log(`  Moved to legacy: ${moved.rows.map((r) => r.table_name).join(", ")}`);
  } else {
    await importLegacy(db);
    const summary = await importSummary(db);
    console.log(`  Organization: ${summary.org.name} (/${summary.org.slug}, ${summary.org.plan})`);
    for (const e of summary.events) console.log(`  ${e.name}: ${e.state}, ${e.ballots} ballots, ${e.voters} voters`);
    for (const m of summary.members) console.log(`  Members: ${m.n} ${m.role}${m.removed ? " (removed)" : ""}`);
  }
  if (commit) {
    await client.query("COMMIT");
    console.log("Committed.");
  } else {
    await client.query("ROLLBACK");
    console.log("Rolled back: nothing was changed. Add --commit to keep it.");
  }
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  console.error(`Stopped and rolled back, nothing was changed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
