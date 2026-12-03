// Copies the first voting app's photos (event covers and candidate photos) into this app's Supabase Storage bucket and
// points the imported events and choices at them. Runs after the import (`pnpm legacy:import -- --commit`).
//
//   node scripts/legacy/photos.mjs            dry run: lists every photo and checks it can be read; changes nothing
//   node scripts/legacy/photos.mjs --commit   copies them and saves the new paths
//
// The copy happens inside Supabase Storage (candidate-media -> voting-media), so no file passes through this computer,
// and the originals stay where they are. It needs SUPABASE_SERVICE_ROLE_KEY for this run only: put it in .env, run,
// then remove it. New names are fixed, so running it again copies only what is still missing.
import { createRequire } from "node:module";

import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

import { applyPhotoPaths, OLD_BUCKET, photoPlan } from "./steps.mjs";

dotenv.config({ path: [".env.local", ".env"], quiet: true });
const require = createRequire(import.meta.url);
const { Client } = require("pg");

const NEW_BUCKET = "voting-media";
const commit = process.argv.includes("--commit");
const { DIRECT_URL, NEXT_PUBLIC_SUPABASE_URL: projectUrl, SUPABASE_SERVICE_ROLE_KEY: serviceKey } = process.env;
if (!DIRECT_URL || !projectUrl) {
  console.error("DIRECT_URL and NEXT_PUBLIC_SUPABASE_URL must be set.");
  process.exit(1);
}
if (commit && !serviceKey) {
  console.error("SUPABASE_SERVICE_ROLE_KEY must be set for --commit (this run only).");
  process.exit(1);
}
console.log(`${commit ? "RUNNING" : "DRY RUN (changes nothing)"}: photos from ${OLD_BUCKET} to ${NEW_BUCKET}`);

const client = new Client({ connectionString: DIRECT_URL, ssl: { rejectUnauthorized: false } });
const db = { exec: (sql) => client.query(sql), query: (sql, params) => client.query(sql, params) };
await client.connect();
try {
  await client.query("BEGIN");
  const { organizationId, plan, skipped } = await photoPlan(db, projectUrl);
  for (const s of skipped) console.log(`  Skipped ${s.kind} ${s.id}: ${s.reason}`);
  console.log(`  ${plan.length} photo(s) to copy (${plan.filter((p) => p.kind === "cover").length} covers).`);

  if (!commit) {
    // Reading the public originals only, to be sure every one is there.
    let missing = 0;
    for (const item of plan) {
      const response = await fetch(item.sourceUrl, { method: "HEAD" });
      if (!response.ok) {
        missing++;
        console.log(`  Cannot read ${item.kind} ${item.id}: HTTP ${response.status}`);
      }
    }
    console.log(missing === 0 ? "  Every original can be read." : `  ${missing} original(s) cannot be read.`);
    await client.query("ROLLBACK");
    console.log("Nothing was changed. Add --commit to copy them.");
  } else {
    const supabase = createClient(projectUrl, serviceKey, { auth: { persistSession: false } });
    const { error: bucketError } = await supabase.storage.getBucket(NEW_BUCKET);
    if (bucketError)
      throw new Error(`The ${NEW_BUCKET} bucket is not there (run pnpm db:deploy first): ${bucketError.message}`);

    const copied = [];
    for (const item of plan) {
      const { error } = await supabase.storage
        .from(OLD_BUCKET)
        .copy(item.sourceKey, item.dest, { destinationBucket: NEW_BUCKET });
      // Already there from an earlier run: use it.
      if (error && !/exists|duplicate/i.test(error.message)) {
        console.log(`  Not copied ${item.kind} ${item.id}: ${error.message}`);
        continue;
      }
      copied.push(item);
    }
    await applyPhotoPaths(db, organizationId, copied);
    await client.query("COMMIT");
    console.log(`  Copied and saved ${copied.length} of ${plan.length}.`);

    if (copied[0]) {
      const check = await fetch(
        `${projectUrl.replace(/\/$/, "")}/storage/v1/object/public/${NEW_BUCKET}/${copied[0].dest}`,
        {
          method: "HEAD",
        },
      );
      console.log(`  A copied photo opens from the new bucket: HTTP ${check.status}`);
    }
    if (copied.length < plan.length) process.exitCode = 1;
  }
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  console.error(`Stopped and rolled back the database changes: ${error.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
