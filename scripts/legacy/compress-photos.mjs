// Shrinks the photos copied from the first voting app to the sizes this app's own uploads use. They were copied as
// they were, full-size phone pictures and posters (2 MB each on average), so an event page with many choices was slow.
//
//   node scripts/legacy/compress-photos.mjs            dry run: shrinks each in memory and prints the sizes, uploads nothing
//   node scripts/legacy/compress-photos.mjs --commit   uploads the small versions, points the events and choices at them,
//                                                      then removes the large copies from voting-media
//
// The same limits as uploads in the app (lib/shrink-image.ts): a choice photo at most 1000 px on its longest side, a
// cover 1600 px, WebP, under 900 KB, nothing cropped. Each new file is cached for a year (its name is never reused).
// The originals stay in the old candidate-media bucket. Needs SUPABASE_SERVICE_ROLE_KEY for --commit only.
import { createRequire } from "node:module";

import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import sharp from "sharp";

import { applyPhotoPaths } from "./steps.mjs";

dotenv.config({ path: [".env.local", ".env"], quiet: true });
const require = createRequire(import.meta.url);
const { Client } = require("pg");

const BUCKET = "voting-media";
const MAX_BYTES = 900 * 1024;
const EDGE = { option: 1000, cover: 1600 };
const commit = process.argv.includes("--commit");
const { DIRECT_URL, NEXT_PUBLIC_SUPABASE_URL: projectUrl, SUPABASE_SERVICE_ROLE_KEY: serviceKey } = process.env;
if (!DIRECT_URL || !projectUrl) throw new Error("DIRECT_URL and NEXT_PUBLIC_SUPABASE_URL must be set.");
if (commit && !serviceKey) throw new Error("SUPABASE_SERVICE_ROLE_KEY must be set for --commit (this run only).");
const publicUrl = (path) => `${projectUrl.replace(/\/$/, "")}/storage/v1/object/public/${BUCKET}/${path}`;
const kb = (n) => `${Math.round(n / 1024)} KB`;

/** The photo as WebP within `edge` px, lowering the quality (then the size) until it is under MAX_BYTES. */
async function shrink(input, edge) {
  for (let size = edge; size >= 400; size = Math.round(size * 0.8))
    for (const quality of [82, 74, 66, 58]) {
      const out = await sharp(input)
        .rotate()
        .resize({ width: size, height: size, fit: "inside", withoutEnlargement: true })
        .webp({ quality, effort: 5 })
        .toBuffer();
      if (out.length <= MAX_BYTES) return out;
    }
  throw new Error("could not get it under 900 KB");
}

/** Downloads a file, giving up on a stalled connection after a minute and trying up to three times. */
async function download(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return Buffer.from(await response.arrayBuffer());
    } catch (error) {
      if (attempt === 3) throw new Error(`Cannot read ${url.split("/").pop()}: ${error.message}`);
    }
  }
}

const connect = async () => {
  const client = new Client({ connectionString: DIRECT_URL, ssl: { rejectUnauthorized: false } });
  client.on("error", () => {}); // a dropped idle connection is reported by the next query instead
  await client.connect();
  return client;
};

console.log(`${commit ? "RUNNING" : "DRY RUN (uploads nothing)"}: shrinking the imported photos`);
try {
  // 1. Which photos: a short read, the connection is closed before any download.
  let client = await connect();
  const org = (await client.query("SELECT id FROM organizations WHERE slug = 'sit'")).rows[0];
  if (!org) throw new Error("The organization is not there.");
  await client.query("BEGIN READ ONLY");
  await client.query("SELECT set_config('app.organization_id', $1, true)", [org.id]);
  // Only the copies from the first app (named …-legacy.<ext>); photos uploaded in this app are already small.
  const items = (
    await client.query(
      `SELECT 'option' AS kind, id, image_path AS path FROM options
        WHERE organization_id = $1 AND image_path ~ '-legacy[.](png|jpg)$'
       UNION ALL
       SELECT 'cover', id, page ->> 'cover' FROM events
        WHERE organization_id = $1 AND page ->> 'cover' ~ '-legacy[.](png|jpg)$'
       ORDER BY 1, 2`,
      [org.id],
    )
  ).rows;
  await client.query("ROLLBACK");
  await client.end();
  console.log(`  ${items.length} photo(s) to shrink.`);

  // 2. Shrink each, with no database connection open.
  let before = 0;
  let after = 0;
  const done = [];
  for (const item of items) {
    const input = await download(publicUrl(item.path));
    const output = await shrink(input, EDGE[item.kind]);
    before += input.length;
    after += output.length;
    process.stdout.write(`  ${done.length + 1}/${items.length} ${kb(input.length)} -> ${kb(output.length)}
`);
    done.push({ ...item, output, dest: item.path.replace(/-legacy\.(png|jpg)$/, "-legacy-web.webp") });
  }
  console.log(
    `  Total: ${kb(before)} -> ${kb(after)} (${Math.round((1 - after / Math.max(before, 1)) * 100)}% smaller).`,
  );
  const biggest = [...done].sort((a, b) => b.output.length - a.output.length)[0];
  if (biggest) console.log(`  Largest after: ${kb(biggest.output.length)}.`);

  if (!commit) {
    console.log("Nothing was uploaded or changed. Add --commit to do it.");
  } else {
    // 3. Upload the small versions, then point the events and choices at them in one short transaction.
    const supabase = createClient(projectUrl, serviceKey, { auth: { persistSession: false } });
    for (const item of done) {
      const { error } = await supabase.storage.from(BUCKET).upload(item.dest, item.output, {
        contentType: "image/webp",
        cacheControl: "31536000",
        upsert: true,
      });
      if (error) throw new Error(`Upload failed for ${item.dest}: ${error.message}`);
    }
    client = await connect();
    const db = { exec: (sql) => client.query(sql), query: (sql, params) => client.query(sql, params) };
    try {
      await client.query("BEGIN");
      await applyPhotoPaths(db, org.id, done, { shrunk: true, before, after });
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      await client.end();
    }
    console.log(`  Uploaded and saved ${done.length}.`);
    // The large copies are no longer used; the originals are still in candidate-media.
    const { error } = await supabase.storage.from(BUCKET).remove(done.map((item) => item.path));
    console.log(
      error ? `  Could not remove the large copies: ${error.message}` : "  Removed the large copies from voting-media.",
    );
    const check = await fetch(publicUrl(done[0].dest), { method: "HEAD" });
    console.log(`  A small photo opens: HTTP ${check.status}, cache ${check.headers.get("cache-control")}`);
  }
} catch (error) {
  console.error(
    `Stopped: ${error.message || error.code || String(error)}${error.errors ? ` (${error.errors.map((e) => e.code || e.message).join(", ")})` : ""}. Nothing in the database was changed.`,
  );
  process.exitCode = 1;
}
