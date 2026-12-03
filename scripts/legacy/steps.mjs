// The steps of taking over the first voting app's database, shared by run.mjs (the real database) and rehearse.mjs
// (a local copy). `db` is anything with `exec(sql)` for many statements and `query(sql, params)` returning { rows }.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const sql = (name) => readFileSync(join(here, name), "utf8");

/** Moves the old app's tables, types and function into the `legacy` schema. */
export async function moveToLegacy(db) {
  await db.exec(sql("move-to-legacy.sql"));
}

/**
 * Copies the old rows into this app. The two "ballot is locked" triggers are paused for this transaction only (the
 * old events are past draft, and their ballots are being restored, not edited) and switched back on before it ends.
 */
export async function importLegacy(db) {
  await db.exec(
    "ALTER TABLE contests DISABLE TRIGGER contests_locked; ALTER TABLE options DISABLE TRIGGER options_locked;",
  );
  await db.exec(sql("import.sql"));
  await db.exec(
    "ALTER TABLE contests ENABLE TRIGGER contests_locked; ALTER TABLE options ENABLE TRIGGER options_locked;",
  );
  const off = await db.query(
    "SELECT tgname FROM pg_trigger WHERE tgname IN ('contests_locked', 'options_locked') AND tgenabled = 'D'",
  );
  if (off.rows.length > 0) throw new Error("A ballot trigger is still paused; nothing will be kept.");
}

/** What the import produced, per event, read the way the app reads it. Needs app.organization_id set. */
export async function importSummary(db) {
  const org = (await db.query("SELECT id, slug, name, plan FROM organizations WHERE slug = 'sit'")).rows[0];
  if (!org) return null;
  await db.query("SELECT set_config('app.organization_id', $1, true)", [org.id]);
  const events = (
    await db.query(
      `SELECT e.slug, e.name, e.state,
              (SELECT count(*)::int FROM ballots b WHERE b.organization_id = e.organization_id AND b.event_id = e.id) AS ballots,
              (SELECT count(*)::int FROM participations p WHERE p.organization_id = e.organization_id AND p.event_id = e.id) AS voters
         FROM events e WHERE e.organization_id = $1 ORDER BY e.created_at`,
      [org.id],
    )
  ).rows;
  const tallies = (
    await db.query(
      `SELECT e.slug, k.title AS contest, o.position + 1 AS no, o.name,
              (SELECT count(*)::int FROM ballot_selections s WHERE s.organization_id = o.organization_id AND s.option_id = o.id) AS votes
         FROM options o JOIN contests k ON k.organization_id = o.organization_id AND k.id = o.contest_id
         JOIN events e ON e.organization_id = o.organization_id AND e.id = o.event_id
        WHERE o.organization_id = $1 ORDER BY e.created_at, k.position, o.position`,
      [org.id],
    )
  ).rows;
  const members = (
    await db.query(
      "SELECT role, (deleted_at IS NOT NULL) AS removed, count(*)::int AS n FROM memberships WHERE organization_id = $1 GROUP BY 1, 2 ORDER BY 1, 2",
      [org.id],
    )
  ).rows;
  return { org, events, tallies, members };
}

/** The first app's bucket, and the address part before an object's key in its public URLs. */
export const OLD_BUCKET = "candidate-media";
const OLD_PREFIX = `/storage/v1/object/public/${OLD_BUCKET}/`;

/**
 * Which old photos still have to be copied: each imported event's cover and each imported candidate's photo, with
 * where it is in the old bucket and where it goes in this app's bucket. The new names are fixed (…-legacy.<ext>), so
 * running the copy again finds the same files. `projectUrl` is the Supabase project the photos must belong to.
 */
export async function photoPlan(db, projectUrl) {
  const org = (await db.query("SELECT id FROM organizations WHERE slug = 'sit'")).rows[0];
  if (!org) throw new Error("The organization is not there yet: run the import first.");
  await db.query("SELECT set_config('app.organization_id', $1, true)", [org.id]);
  const rows = (
    await db.query(
      `SELECT 'cover' AS kind, e.id, l.cover_image_url AS url
         FROM events e JOIN legacy.events l ON l.id = e.id
        WHERE e.organization_id = $1 AND l.cover_image_url IS NOT NULL AND coalesce(e.page ->> 'cover', '') = ''
       UNION ALL
       SELECT 'option', o.id, c.photo_url
         FROM options o JOIN legacy.candidates c ON c.id = o.id
        WHERE o.organization_id = $1 AND c.photo_url IS NOT NULL AND o.image_path IS NULL
       ORDER BY 1, 2`,
      [org.id],
    )
  ).rows;
  const origin = new URL(projectUrl).origin;
  const plan = [];
  const skipped = [];
  for (const row of rows) {
    const url = new URL(row.url);
    const ext = url.pathname.split(".").pop().toLowerCase().replace("jpeg", "jpg");
    if (url.origin !== origin || !url.pathname.startsWith(OLD_PREFIX) || !["png", "jpg", "webp"].includes(ext)) {
      skipped.push({ ...row, reason: "not a png/jpg/webp in this project's old bucket" });
      continue;
    }
    plan.push({
      kind: row.kind,
      id: row.id,
      sourceUrl: row.url,
      sourceKey: decodeURIComponent(url.pathname.slice(OLD_PREFIX.length)),
      dest: `${org.id}/${row.kind}-${row.id}-legacy.${ext}`,
    });
  }
  return { organizationId: org.id, plan, skipped };
}

/**
 * Points the imported events and choices at their copied photos. The "ballot is locked" trigger on options is paused
 * for this transaction only, as in the import: the picture of a finished choice is being restored, not edited.
 */
export async function applyPhotoPaths(db, organizationId, copied, note = { from: OLD_BUCKET }) {
  await db.query("SELECT set_config('app.organization_id', $1, true)", [organizationId]);
  await db.exec("ALTER TABLE options DISABLE TRIGGER options_locked;");
  for (const item of copied) {
    if (item.kind === "option")
      await db.query("UPDATE options SET image_path = $1 WHERE organization_id = $2 AND id = $3", [
        item.dest,
        organizationId,
        item.id,
      ]);
    else
      await db.query(
        "UPDATE events SET page = jsonb_set(page, '{cover}', to_jsonb($1::text)) WHERE organization_id = $2 AND id = $3",
        [item.dest, organizationId, item.id],
      );
  }
  if (copied.length > 0)
    await db.query(
      "INSERT INTO audit_events (organization_id, action, entity, entity_id, data) VALUES ($1, 'organization.imported', 'organization', $2, $3)",
      [organizationId, organizationId, JSON.stringify({ photos: copied.length, ...note })],
    );
  await db.exec("ALTER TABLE options ENABLE TRIGGER options_locked;");
  const off = await db.query("SELECT 1 FROM pg_trigger WHERE tgname = 'options_locked' AND tgenabled = 'D'");
  if (off.rows.length > 0) throw new Error("The options trigger is still paused; nothing will be kept.");
}
