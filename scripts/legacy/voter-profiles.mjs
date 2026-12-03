// Gives the voters imported from the first app a profile (their Google name and photo), so "Who voted" shows them by
// name. New voters get one when they vote (rememberVoterProfile). Reads Supabase's own auth.users, which only exists in
// the hosted database. Adds missing profiles only; never changes one that exists.
//
//   node scripts/legacy/voter-profiles.mjs            dry run: says how many would be added, changes nothing
//   node scripts/legacy/voter-profiles.mjs --commit   adds them
import { createRequire } from "node:module";

import dotenv from "dotenv";

dotenv.config({ path: [".env.local", ".env"], quiet: true });
const require = createRequire(import.meta.url);
const { Client } = require("pg");

const commit = process.argv.includes("--commit");
const client = new Client({ connectionString: process.env.DIRECT_URL, ssl: { rejectUnauthorized: false } });
client.on("notice", (notice) => console.log(`  ${notice.message}`));
await client.connect();
console.log(`${commit ? "RUNNING" : "DRY RUN (rolls back)"}: profiles for imported voters`);
try {
  await client.query("BEGIN");
  const org = (await client.query("SELECT id FROM organizations WHERE slug = 'sit'")).rows[0];
  if (!org) throw new Error("The organization is not there.");
  // Participations are read as the organization, the way the app reads them.
  await client.query("SELECT set_config('app.organization_id', $1, true)", [org.id]);
  const { rows } = await client.query(
    `SELECT count(DISTINCT user_id)::int AS n FROM participations WHERE user_id IS NOT NULL`,
  );
  console.log(`  ${rows[0].n} people voted with an account.`);
  // Each profile is written as its own person, as the app does (users_create allows only yourself).
  await client.query(`
    DO $$
    DECLARE r record; added integer := 0;
    BEGIN
      FOR r IN
        SELECT DISTINCT p.user_id AS id, lower(u.email) AS email,
               nullif(coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'), '') AS full_name,
               CASE WHEN u.raw_user_meta_data ->> 'avatar_url' LIKE 'https://%'
                     AND length(u.raw_user_meta_data ->> 'avatar_url') <= 600
                    THEN u.raw_user_meta_data ->> 'avatar_url' END AS avatar
          FROM participations p JOIN auth.users u ON u.id = p.user_id
         WHERE p.user_id IS NOT NULL AND u.email IS NOT NULL
      LOOP
        PERFORM set_config('app.user_id', r.id::text, true);
        INSERT INTO users (id, email, full_name, avatar_url) VALUES (r.id, r.email, r.full_name, r.avatar)
        ON CONFLICT (id) DO NOTHING;
        IF FOUND THEN added := added + 1; END IF;
      END LOOP;
      RAISE NOTICE 'Profiles added: %', added;
    END
    $$;`);
  const named = await client.query(
    `SELECT count(*)::int AS n FROM voter_profiles(ARRAY(SELECT DISTINCT user_id FROM participations WHERE user_id IS NOT NULL))`,
  );
  console.log(`  "Who voted" can now name ${named.rows[0].n} of them.`);
  await client.query(commit ? "COMMIT" : "ROLLBACK");
  console.log(commit ? "Committed." : "Rolled back: nothing was changed. Add --commit to keep it.");
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  console.error(`Stopped and rolled back: ${error.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
